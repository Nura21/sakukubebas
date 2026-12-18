import { getPeriodBounds } from '../utils/format';

import { reportExportService } from './reportExportService';

/**
 * Compatibility wrapper preserving excelExportService call sites while delegating to
 * the unified v3.0 3-format reportExportService (ExcelJS, PDF A4, CSV UTF-8 BOM).
 */
export const excelExportService = {
  async buildActiveMonthWorkbookBlob(periodId: string): Promise<{
    blob: Blob;
    fileName: string;
    periodLabel: string;
  }> {
    const snapshot = await reportExportService.loadReportSnapshot(periodId);
    const { blob, fileName } = await reportExportService.buildExcelBlob(snapshot);
    const bounds = getPeriodBounds(snapshot.dashboard.period.period_key);
    return { blob, fileName, periodLabel: bounds.displayLabel };
  },

  async exportActiveMonthExcel(periodId: string): Promise<string> {
    return reportExportService.exportReport(periodId, 'excel');
  },
};
