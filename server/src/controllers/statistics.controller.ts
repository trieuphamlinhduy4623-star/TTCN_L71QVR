import type { Response } from 'express';
import type { AuthRequest } from '../types/index';
import * as statisticsService from '../services/statistics.service';

/**
 * Lay thong ke tong quan he thong voi filter thoi gian
 */
export async function getOverview(req: AuthRequest, res: Response): Promise<void> {
  try {
    // Nhận query params: startDate, endDate, period (7days, 30days, 90days, 1year, custom)
    const { startDate, endDate, period } = req.query;

    let start: Date | undefined;
    let end: Date | undefined;

    if (period) {
      // Tính toán dựa trên period preset
      end = new Date();
      switch (period) {
        case '7days':
          start = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
          break;
        case '30days':
          start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
          break;
        case '90days':
          start = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
          break;
        case '1year':
          start = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
          break;
        default:
          start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default 30 days
      }
    } else if (startDate && endDate) {
      // Custom date range
      start = new Date(startDate as string);
      end = new Date(endDate as string);
    }

    const stats = await statisticsService.getOverviewStatistics(start, end);
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Loi khi lay thong ke:', error);
    res.status(500).json({
      success: false,
      message: 'Loi server khi lay thong ke'
    });
  }
}
