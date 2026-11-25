package mx.tecmi.designer;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;

import androidx.core.content.FileProvider;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class NativeExports {
    private static final int MAX_BYTES = 128 * 1024 * 1024;
    private static final int CHUNK_BYTES = 192 * 1024;
    private static final long SHARE_TTL_MS = 24L * 60 * 60 * 1000;

    private final MainActivity activity;
    private final File directory;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private Pending pending;
    private boolean closed;

    NativeExports(MainActivity activity) {
        this.activity = activity;
        this.directory = new File(activity.getCacheDir(), "exports");
    }

    void receive(String message, JavaScriptReplyProxy reply) {
        if (closed || message == null || message.length() > CHUNK_BYTES * 4 / 3 + 1024) return;
        String id = "";
        try {
            JSONObject json = new JSONObject(message);
            id = json.getString("id");
            if (!id.matches("[a-z0-9-]{1,64}")) return;
            switch (json.getString("type")) {
                case "start":
                    start(json, id);
                    respond(reply, id, true, null, null, false);
                    break;
                case "append":
                    append(requireTransfer(id), json.getString("data"));
                    respond(reply, id, true, null, null, false);
                    break;
                case "finish":
                    finish(requireTransfer(id), reply);
                    break;
                case "abort":
                    if (pending != null && id.equals(pending.id) && pending.stream != null) {
                        discard(pending);
                    }
                    respond(reply, id, true, null, null, false);
                    break;
                default:
                    respond(reply, id, false, "Operación de exportación desconocida.", null, false);
            }
        } catch (JSONException | IOException | IllegalArgumentException error) {
            if (pending != null && id.equals(pending.id) && pending.stream != null) discard(pending);
            respond(reply, id, false, "No se pudo preparar el archivo para exportar.", null, false);
        }
    }

    private void start(JSONObject json, String id) throws IOException, JSONException {
        if (pending != null) throw new IOException("Transfer busy");
        long bytes = json.getLong("bytes");
        String mode = json.getString("mode");
        String mime = json.getString("mime");
        if (bytes < 0 || bytes > MAX_BYTES || !(mode.equals("save") || mode.equals("share"))) {
            throw new IOException("Invalid transfer arguments");
        }
        if (!mime.matches("[a-z0-9][a-z0-9.+-]{0,50}/[a-z0-9][a-z0-9.+-]{0,60}")) {
            mime = "application/octet-stream";
        }
        String name = json.getString("name").replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (name.isEmpty() || name.equals(".") || name.equals("..")) name = "diseno-tecmi";
        if (name.length() > 120) name = name.substring(0, 100) + "-" + name.substring(name.length() - 19);

        cleanExpiredShares();
        File folder = new File(directory, UUID.randomUUID().toString());
        if (!folder.mkdirs()) throw new IOException("Cannot create export directory");
        File file = new File(folder, name);
        try {
            pending = new Pending(id, mode, mime, file, bytes);
        } catch (IOException error) {
            file.delete();
            folder.delete();
            throw error;
        }
    }

    private Pending requireTransfer(String id) throws IOException {
        if (pending == null || !id.equals(pending.id) || pending.stream == null) {
            throw new IOException("Invalid transfer");
        }
        return pending;
    }

    private void append(Pending transfer, String encoded) throws IOException {
        byte[] chunk = Base64.decode(encoded, Base64.DEFAULT);
        if (chunk.length == 0 || chunk.length > CHUNK_BYTES || transfer.written + chunk.length > transfer.bytes) {
            throw new IOException("Invalid transfer length");
        }
        transfer.stream.write(chunk);
        transfer.written += chunk.length;
    }

    private void finish(Pending transfer, JavaScriptReplyProxy reply) throws IOException {
        if (transfer.bytes != transfer.written) throw new IOException("Incomplete transfer");
        transfer.stream.close();
        transfer.stream = null;
        transfer.reply = reply;
        try {
            if ("save".equals(transfer.mode)) {
                activity.chooseExport(transfer.file.getName(), transfer.mime);
                return;
            }
            Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".share", transfer.file);
            Intent send = new Intent(Intent.ACTION_SEND).setType(transfer.mime).putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(transfer.file.getName(), uri));
            activity.startActivity(Intent.createChooser(send, activity.getString(R.string.share_design)));
            pending = null;
            respond(reply, transfer.id, true, null, transfer.file.getName(), false);
        } catch (RuntimeException error) {
            discard(transfer);
            respond(reply, transfer.id, false, "Android no pudo abrir el menú de archivos.", null, false);
        }
    }

    void saveResult(Uri destination) {
        Pending transfer = pending;
        if (transfer == null || transfer.stream != null || transfer.saving) return;
        if (destination == null || !"content".equals(destination.getScheme())) {
            discard(transfer);
            respond(transfer.reply, transfer.id, true, null, null, true);
            return;
        }
        transfer.saving = true;
        worker.execute(() -> {
            String name;
            try (FileInputStream input = new FileInputStream(transfer.file);
                 OutputStream output = activity.getContentResolver().openOutputStream(destination, "w")) {
                if (output == null) throw new IOException("Missing output stream");
                byte[] buffer = new byte[64 * 1024];
                int bytes;
                while ((bytes = input.read(buffer)) != -1) output.write(buffer, 0, bytes);
                name = documentName(destination, transfer.file.getName());
            } catch (IOException | RuntimeException error) {
                name = null;
            }
            String savedName = name;
            activity.runOnUiThread(() -> {
                discard(transfer);
                if (!closed) respond(transfer.reply, transfer.id, savedName != null,
                    "No se pudo escribir el archivo en el destino elegido.", savedName, false);
            });
        });
    }

    private String documentName(Uri uri, String fallback) {
        try (android.database.Cursor cursor = activity.getContentResolver().query(uri,
                new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && !cursor.isNull(0)) return cursor.getString(0);
        } catch (RuntimeException ignored) {
            // Some document providers omit the display name after creation.
        }
        return fallback;
    }

    private void cleanExpiredShares() {
        File[] folders = directory.listFiles();
        if (folders == null) return;
        long expiration = System.currentTimeMillis() - SHARE_TTL_MS;
        for (File folder : folders) {
            if (folder.lastModified() >= expiration) continue;
            File[] children = folder.listFiles();
            if (children != null) for (File child : children) child.delete();
            folder.delete();
        }
    }

    private void discard(Pending transfer) {
        if (transfer.stream != null) {
            try {
                transfer.stream.close();
            } catch (IOException ignored) {
                // The incomplete private file is discarded below.
            }
            transfer.stream = null;
        }
        transfer.file.delete();
        transfer.file.getParentFile().delete();
        if (pending == transfer) pending = null;
    }

    private static void respond(JavaScriptReplyProxy reply, String id, boolean okay, String error,
                                String name, boolean cancelled) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        try {
            JSONObject result = new JSONObject().put("id", id).put("ok", okay);
            if (cancelled) result.put("cancelled", true);
            if (name != null) result.put("name", name);
            if (!okay) result.put("error", error);
            reply.postMessage(result.toString());
        } catch (JSONException | RuntimeException ignored) {
            // The page may have been closed while Android displayed the picker.
        }
    }

    void close() {
        closed = true;
        if (pending != null && !pending.saving) discard(pending);
        worker.shutdown();
    }

    private static final class Pending {
        final String id;
        final String mode;
        final String mime;
        final File file;
        final long bytes;
        long written;
        OutputStream stream;
        JavaScriptReplyProxy reply;
        boolean saving;

        Pending(String id, String mode, String mime, File file, long bytes) throws IOException {
            this.id = id;
            this.mode = mode;
            this.mime = mime;
            this.file = file;
            this.bytes = bytes;
            this.stream = new BufferedOutputStream(new FileOutputStream(file));
        }
    }
}
