import { isDbConnected } from '../config/db.js';
import { successResponse } from '../utils/apiResponse.js';

/**
 * @desc   Check API health and connectivity
 * @route  GET /api/health
 * @access Public
 */
export const getHealth = (req, res) => {
  const healthData = {
    service: 'PlaceTrack Backend API',
    status: 'healthy',
    uptime: `${Math.floor(process.uptime())}s`,
    environment: process.env.NODE_ENV || 'development',
    database: {
      connected: isDbConnected(),
      status: isDbConnected() ? 'connected' : 'disconnected'
    }
  };

  return successResponse(res, 200, 'PlaceTrack API is operational', healthData);
};

