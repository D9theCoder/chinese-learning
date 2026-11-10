/** Responses carrying learner or textbook data, error bodies included, stay out of shared caches. */
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
