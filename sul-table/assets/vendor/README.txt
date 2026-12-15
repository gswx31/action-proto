three.js 0.187.0 addons (MIT, see LICENSE), unchanged copies from
https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/
  loaders/GLTFLoader.js
  utils/BufferGeometryUtils.js   (GLTFLoader imports it)
  utils/SkeletonUtils.js         (GLTFLoader imports it; chars.js uses clone())
Their `from 'three'` imports resolve through the page importmap
("three" -> ../shared/vendor/three-0.187.0/three.module.min.js).
