// The parts of three.js the close-ups use, in their own file so only these are
// bundled, and only downloaded when closeup.js asks.
export {
  WebGLRenderer, Scene, Group, Mesh, PerspectiveCamera, AmbientLight, DirectionalLight,
  MeshLambertMaterial, Color, ColorManagement, LinearSRGBColorSpace,
  BoxGeometry, CylinderGeometry, TorusGeometry, IcosahedronGeometry, ConeGeometry,
} from 'three';
