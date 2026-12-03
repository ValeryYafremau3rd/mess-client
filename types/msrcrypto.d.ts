declare module '@privacyresearch/libsignal-protocol-typescript/lib/msrcrypto' {
  const crypto: {
    subtle: SubtleCrypto;
    initPrng(bytes: number[]): void;
    useWebWorkers(enabled: boolean): void;
  };
  export default crypto;
}
