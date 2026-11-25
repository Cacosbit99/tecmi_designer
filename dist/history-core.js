(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.UnesHistory=factory();})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  // Count UTF-16 bytes conservatively, independently of engine string compression.
  const bytes=value=>value.length*2;
  function create({maxEntries=35,maxBytes=32*1024*1024}={}) {
    if(!Number.isInteger(maxEntries)||maxEntries<1||!Number.isFinite(maxBytes)||maxBytes<1)throw new Error('Presupuesto de historial no válido.');
    const past=[],future=[];let retained=0,evicted=0;
    const serialize=value=>typeof value==='string'?value:JSON.stringify(value);
    function pop(stack){const value=stack.pop();if(value!==undefined)retained-=bytes(value);return value;}
    function clearStack(stack){while(stack.length)pop(stack);}
    function trim(protectedStack) {
      // Retain one usable undo/redo target if a single imported document exceeds
      // the budget. The current editable document is never retained or discarded here.
      while(past.length+future.length>1&&(retained>maxBytes||past.length+future.length>maxEntries)) {
        const preferred=protectedStack===past?future:past,stack=preferred.length?preferred:protectedStack;
        retained-=bytes(stack.shift());evicted++;
      }
    }
    function push(stack,value){const text=serialize(value);stack.push(text);retained+=bytes(text);trim(stack);}
    function capture(value){clearStack(future);const text=serialize(value);if(past.at(-1)!==text)push(past,text);}
    function undo(current){if(!past.length)return null;const value=pop(past);push(future,current);return JSON.parse(value);}
    function redo(current){if(!future.length)return null;const value=pop(future);push(past,current);return JSON.parse(value);}
    function clear(){clearStack(past);clearStack(future);}
    return {capture,undo,redo,clear,get canUndo(){return past.length>0;},get canRedo(){return future.length>0;},
      stats:()=>({past:past.length,future:future.length,retainedBytes:retained,maxBytes,maxEntries,evicted,oversized:retained>maxBytes})};
  }
  return {create};
});
