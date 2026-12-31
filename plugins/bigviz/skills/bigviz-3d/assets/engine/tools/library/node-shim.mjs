// three's FBXLoader only needs an <img> stand-in under node (textures are packed separately).
const img = () => ({ addEventListener() {}, removeEventListener() {}, setAttribute() {}, style: {} })
globalThis.document ??= { createElementNS: img, createElement: img }
globalThis.self ??= globalThis
