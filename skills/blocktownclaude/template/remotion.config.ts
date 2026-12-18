import { Config } from '@remotion/cli/config';
Config.setEntryPoint('./src/index.ts');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setChromiumOpenGlRenderer('angle'); // WebGL in headless Chrome (needed for the 3D sets)
Config.setConcurrency(4);
Config.setCodec('h264');
Config.setPixelFormat('yuv420p');
