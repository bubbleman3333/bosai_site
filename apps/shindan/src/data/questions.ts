// 第 1 診断の質問。定義の実体は src/quizzes/oshikatsu/ja.ts
import { OSHIKATSU_JA } from '../quizzes/oshikatsu/ja.ts';
import type { ChoiceDef, QuestionDef } from '../quizzes/types.ts';

export type Choice = ChoiceDef;
export type Question = QuestionDef;

export const QUESTIONS: Question[] = OSHIKATSU_JA.questions;
