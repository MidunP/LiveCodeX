import {
  listSupportedLanguages,
  runCodeService,
  submitSolutionService,
} from "../services/execution/executionService.js";
import { runExecutionSchema, submitExecutionSchema } from "../validators/executionValidator.js";

export async function getExecutionLanguages(_req, res, next) {
  try {
    const result = await listSupportedLanguages();
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function runCode(req, res, next) {
  try {
    const payload = runExecutionSchema.parse(req.body);
    const result = await runCodeService(payload);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function submitSolution(req, res, next) {
  try {
    const payload = submitExecutionSchema.parse(req.body);
    const result = await submitSolutionService({
      user: req.user,
      ...payload,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
