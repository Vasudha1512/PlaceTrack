/**
 * PlaceTrack - Isolated Demo Server Launcher
 * Launches the PlaceTrack backend connected strictly to 'placetrack_demo'.
 */

process.env.DEMO_MODE = 'true';
import('../server.js');
