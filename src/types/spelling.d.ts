declare module 'nspell' {
  const nspell: (dictionary: unknown) => {
    correct(word: string): boolean;
    suggest(word: string): string[];
  };
  export default nspell;
}

declare module 'dictionary-en' {
  const dictionary: unknown;
  export default dictionary;
}

declare module 'dictionary-en-gb' {
  const dictionary: unknown;
  export default dictionary;
}