import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { OSHIKATSU_JA } from '../quizzes/oshikatsu/ja';
import { makeEnv, type QuizEnv } from '../lib/quizEnv';
import { BASE } from '../lib/config';

export const QuizContext = createContext<QuizEnv>(makeEnv(OSHIKATSU_JA, BASE));
export const useQuiz = () => useContext(QuizContext);
