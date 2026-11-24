import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import {
  VantukoRulesEngine,
  LocalRulesLoader,
  RuleNotFoundError,
  RuleEvaluationError,
} from '@vantuko/rules-sdk';

const app = express();
app.use(express.json());

const PORT = process.env.PORT ?? 3002;
const RULE_FILE_SLUG = process.env.RULE_FILE_SLUG ?? 'cart-discounts.json';
const WORKSPACE_ID = process.env.WORKSPACE_ID ?? 'default';

// 1. Initialize engine with optional tracing
const engine = new VantukoRulesEngine({ trace: process.env.RULE_TRACE === 'true' });

async function loadRules() {
  const localLoader = new LocalRulesLoader(path.join(__dirname, '../rules'));
  const rules = await localLoader.load();
  console.log(`[Rules] Loaded ${rules.length} rule(s) from local ./rules/ folder`);
  engine.loadRules(rules);
}

// 2. Per-tenant rule evaluation endpoint
app.post('/evaluate', async (req: Request, res: Response) => {
  const tenantKey = (req.headers['x-tenant-key'] as string) || null;
  const context = req.body ?? {};

  try {
    const evaluation = await engine.evaluateForTenant(
      tenantKey,
      RULE_FILE_SLUG,
      context
    );
    console.log({evaluation});
    
    res.json({
      tenant: tenantKey ?? 'shared',
      rule: RULE_FILE_SLUG,
      result: evaluation.result,
      performance: evaluation.performance,
    });
  } catch (error) {
    if (error instanceof RuleNotFoundError) {
      return res.status(404).json({
        error: 'rule_not_found',
        message: `No rule found for tenant "${tenantKey ?? 'shared'}" and file "${RULE_FILE_SLUG}"`,
      });
    }
    if (error instanceof RuleEvaluationError) {
      return res.status(422).json({
        error: 'rule_evaluation_error',
        message: error.message,
      });
    }
    res.status(500).json({ error: 'internal_error', message: String(error) });
  }
});

// 3. Hot reload rules without server restart
app.post('/refresh', async (_req: Request, res: Response) => {
  const localLoader = new LocalRulesLoader(path.join(__dirname, '../rules'));
  await engine.refresh(localLoader);
  res.json({ success: true, message: 'Rules reloaded from disk' });
});

loadRules().then(() => {
  app.listen(PORT, () => {
    console.log(`Rules server ready at http://localhost:${PORT} (Workspace: ${WORKSPACE_ID})`);
  });
});