# Contrato de bloques de IA — v1

Desde la versión 0.4 los bloques de imagen/edición usan AI Horde como opción gratuita. Este documento describe la opción **API propia · servidor** y el bloque de video. El conector gratuito se detalla en `PROVIDER_TESTING.md`.

La interfaz ejecuta los bloques en el orden del arreglo `flow`. Un bloque `prompt` aporta la instrucción por defecto; `compose` exporta el lienzo. Los bloques `image`, `edit` y `video` solicitan un trabajo al backend del mismo origen.

## Crear trabajo

`POST /api/ai/generate`, `Content-Type: application/json`

```json
{
  "blockId": "identificador-del-bloque",
  "type": "image",
  "prompt": "Composición documental azul con iluminación natural",
  "document": { "width": 1920, "height": 1080 },
  "source": null
}
```

`type` es `image`, `edit` o `video`. `source` contiene `{id,type,src}` cuando un bloque usa la capa seleccionada o el resultado del bloque anterior. Para producción se recomienda subir el recurso a almacenamiento privado y enviar un identificador del servidor: los archivos en `src` pueden ser grandes y no deben enviarse directamente al proveedor sin validación.

Respuesta sincrónica:

```json
{"status":"completed","asset":{"type":"image","url":"/assets/resultado.png","name":"Escena generada"}}
```

Respuesta asincrónica:

```json
{"status":"queued","jobId":"trabajo-123"}
```

Luego `GET /api/ai/jobs/trabajo-123` devuelve `queued`, `running`, `completed` con `asset`, o `failed` con `message`. La interfaz consulta cada 2 segundos hasta 2 minutos. El recurso debe tener URL del mismo origen para que la exportación PNG funcione. El video se muestra como capa; la exportación PNG toma el fotograma visible, no genera un MP4 final.

## Adaptadores previstos

1. Validar usuario, tipo de bloque, dimensiones, tamaño del recurso, cuota y permisos.
2. Resolver el proveedor configurado en el servidor. Los secretos permanecen fuera del navegador.
3. Traducir el bloque al formato del proveedor (por ejemplo un workflow de ComfyUI o una API de imagen/video), guardar el trabajo y consultar su estado.
4. Copiar el resultado a almacenamiento del mismo origen y devolver su URL.
5. Conservar metadatos `blockId`, modelo, prompt y capa de origen para trazabilidad.

Desde 0.7 existe un backend local Node/SQLite. El contrato actualizado y los proveedores admitidos se documentan en `BACKEND.md`. La autenticación multiusuario para publicación en Internet queda fuera de este servidor local.
