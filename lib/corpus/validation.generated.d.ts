import type { LessonCorpus } from './lesson.generated';
import type { AppendixRecord } from './appendix.generated';
export declare function validateLesson(data: unknown): data is LessonCorpus;
export declare function validateAppendix(data: unknown): data is AppendixRecord;
