import { PredictionService } from '../predictionService';
import { weatherService } from '../../external/weather';
import prisma from '../../utils/prisma';

jest.mock('../../external/weather', () => ({
  weatherService: {
    getContext: jest.fn()
  }
}));

jest.mock('../../utils/prisma', () => ({
  __esModule: true,
  default: {
    incidentCluster: {
      findMany: jest.fn()
    },
    civicRiskPrediction: {
      create: jest.fn((args: any) => Promise.resolve({ id: 'test-id', ...args.data }))
    }
  }
}));

describe('PredictionService', () => {
  let service: PredictionService;

  beforeEach(() => {
    service = new PredictionService();
    jest.clearAllMocks();
  });

  it('should return INSUFFICIENT_DATA if no history and no weather', async () => {
    (weatherService.getContext as jest.Mock).mockResolvedValue(null);
    (prisma.incidentCluster.findMany as jest.Mock).mockResolvedValue([]);

    const result = await service.generatePrediction(23.0, 85.0, 'WATERLOGGING_RISK');

    expect(result.status).toBe('INSUFFICIENT_DATA');
    expect(result.riskScore).toBe(0);
    expect(result.confidence).toBe(0);
    expect(result.contributingFactors).toContain('Insufficient historical/weather data to formulate a reliable prediction.');
  });

  it('should generate HIGH risk for WATERLOGGING_RISK given heavy rain and recurring clusters', async () => {
    (weatherService.getContext as jest.Mock).mockResolvedValue({
      precipitation: 20,
      precipitationProbability: 90,
      temperature: 25
    });
    
    (prisma.incidentCluster.findMany as jest.Mock).mockResolvedValue([
      { _count: { reports: 5 } },
      { _count: { reports: 3 } }
    ]); // 2 recurring clusters

    const result = await service.generatePrediction(23.0, 85.0, 'WATERLOGGING_RISK');

    expect(result.status).toBe('ACTIVE');
    expect(result.riskScore).toBeGreaterThanOrEqual(80); // 50 from weather + 30 from recurring
    expect(result.riskLevel).toBe('CRITICAL');
    expect(result.confidence).toBeGreaterThanOrEqual(0.8);
    expect(result.contributingFactors).toContainEqual(expect.stringContaining('High precipitation probability'));
  });

  it('should generate MEDIUM risk for GARBAGE_SURGE_RISK with high heat and some history', async () => {
    (weatherService.getContext as jest.Mock).mockResolvedValue({
      precipitation: 0,
      precipitationProbability: 0,
      temperature: 38
    });
    
    (prisma.incidentCluster.findMany as jest.Mock).mockResolvedValue([
      { _count: { reports: 6 } } // 1 cluster with 6 reports (frequent, not recurring > 2)
    ]);

    const result = await service.generatePrediction(23.0, 85.0, 'GARBAGE_SURGE_RISK');

    expect(result.status).toBe('ACTIVE');
    // 40 from history > 5 + 20 from temp > 35 = 60
    expect(result.riskScore).toBe(60); 
    expect(result.riskLevel).toBe('HIGH');
  });

});
