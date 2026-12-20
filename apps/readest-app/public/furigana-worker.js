// Loaded only for the first annotated section. The worker's own origin serves
// the tokenizer and all twelve IPADIC tables, even in the desktop build.
importScripts('/vendor/kuromoji/kuromoji.js');

const ready = new Promise((resolve, reject) => {
  self.kuromoji.builder({ dicPath: '/vendor/kuromoji/dict/' }).build((error, tokenizer) => {
    if (error) reject(error);
    else resolve(tokenizer);
  });
});

self.onmessage = async ({ data: { id, text } }) => {
  try {
    const tokenizer = await ready;
    const tokens = [];
    // Keep the Viterbi lattice bounded even for a chapter without punctuation.
    for (const part of text.match(/[^\n。！？]{1,512}|[\n。！？]+/gu) ?? []) {
      if (!/\p{Script=Han}/u.test(part)) {
        tokens.push([part, '']);
        continue;
      }
      for (const token of tokenizer.tokenize(part)) {
        tokens.push([token.surface_form, token.reading || '']);
      }
    }
    self.postMessage({ id, tokens });
  } catch {
    self.postMessage({ id });
  }
};
