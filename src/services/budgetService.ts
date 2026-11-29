import { getDatabase } from '../db/database';

import { backupService } from './backupService';
import { categoryService } from './categoryService';
import { demoDataService } from './demoDataService';
import { periodService } from './periodService';
import { transactionService } from './transactionService';

/**
 * Unified façade composing the focused SQLite domain services.
 * Keeps call sites simple while preserving strict separation of concerns.
 */
export const budgetService = {
  async init(): Promise<void> {
    await getDatabase();
  },
  ...periodService,
  ...categoryService,
  ...transactionService,
  ...backupService,
  ...demoDataService,
};
