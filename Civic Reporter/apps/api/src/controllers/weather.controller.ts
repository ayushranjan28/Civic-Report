import { Request, Response } from 'express';
import { weatherService } from '../external/weather';

export const getContext = async (req: Request, res: Response): Promise<void> => {
  try {
    const lat = parseFloat(req.query.lat as string);
    const lng = parseFloat(req.query.lng as string);

    if (isNaN(lat) || isNaN(lng)) {
      res.status(400).json({ success: false, message: 'Invalid latitude or longitude' });
      return;
    }

    const context = await weatherService.getContext(lat, lng);
    
    if (!context) {
      // Return 200 with null context so the frontend doesn't throw errors, 
      // it just gracefully shows "Weather unavailable"
      res.status(200).json({ success: true, data: null });
      return;
    }

    res.status(200).json({ success: true, data: context });
  } catch (error: any) {
    console.error(`[WeatherController] Error: ${error.message}`);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};
