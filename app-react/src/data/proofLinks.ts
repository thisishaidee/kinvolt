/**
 * proof-link data from the original html file, unchanged.
 * L: named solana devnet transactions. B: the 12 contributions.
 */
export const L = {
  grad: 'https://explorer.solana.com/tx/3xswmk5Rv5fPHcZyaxSsZw2puAqcsAXrg28vuqRtsJLzhXJQuthNvjhrZ1psUr8JvTGzK3urFeWKiEYJAypBrDvj?cluster=devnet',
  sell: 'https://explorer.solana.com/tx/5tyTxTwtKRo8wJ63g6DP7ckSSpCWtiXFwcSmEPcEzydbvQDU4opFbhfc3Pk7UtHyvZv4cNCbviN8fiNCemuSjycY?cluster=devnet',
  pay: 'https://explorer.solana.com/tx/39GXpG9W59VHC1G9dgcyJmvEHidjQfrV1yaefixqxNRVtWAi3pGjctiiZ9cpDWsvrKwTtzvNQscM4ko7zU9EdhyC?cluster=devnet',
  multi: 'https://explorer.solana.com/tx/4GF9ghXPPM4z59nkPioiK13XTtDcet4JuAPdUViDYTm18SAhgmncir4EPrYPNuaWZUn35aU86EGrWvbTAh8uRaxM?cluster=devnet',
  receipt: 'https://explorer.solana.com/tx/5MzfEUGd18J4oX5GiXjJEzHL5QwRcT8eQ6SWPq7wcjUHmanAv9wyw7AEjZFfP64atYsBRCy3Dm5LEw7RFBebiyTc?cluster=devnet',
  anchor: 'https://explorer.solana.com/tx/2zhVbb4SEbnT2XG5UKwrjopjNkT7xrT6acjzuKKKiTZGuZWm6nD8gdryNPi6a4LDA7uLP4LJs27B3S5q9dy4S9DY?cluster=devnet',
} as const;

export type ProofKey = keyof typeof L;

export const B: ReadonlyArray<readonly [string, string, string]> = [
  ['Household 1', '0.090000000', 'https://explorer.solana.com/tx/pm1GqYD1o3gLswnUsr2qDG8oULnDqnUxK9jKycZ96KQyXtGk5rgKi6uWfFq3Q16tY3nmbP42ro5j6GSbpVFC9vJ?cluster=devnet'],
  ['Household 2', '0.085000000', 'https://explorer.solana.com/tx/3Tgfd4XM99FX9msv7wXJsBmw8vX3fcLERvGi4yimHACzxAqTT18jEhscHqriF937SKYbBe684fMdLxJr2YdQYVPJ?cluster=devnet'],
  ['Household 3', '0.080000000', 'https://explorer.solana.com/tx/28t95RV97EkbUPTRebaLgGviHQNcG8P8Q4ENRyffs5xfDEFnyoX34cjfaoXXUHt3QWVV2MDGtSJjkofxHwEX1Dfx?cluster=devnet'],
  ['Household 4', '0.080000000', 'https://explorer.solana.com/tx/54wwubjqLz4NGjPJETsiR9rbrB7Z542Ag7dFMFyLcFrbkCv3xpo3XrRSygmA26rd9KrvWuuwW4XoUtgEYtgbfHco?cluster=devnet'],
  ['Household 5', '0.075000000', 'https://explorer.solana.com/tx/56pJQLViwS5jEv1B63xaZvDU8r7FUdeWp66fkKvMVqp496XfEw7DLa2WdhTWtGZXrZPcbMQzV95oAjxPypC4QzCQ?cluster=devnet'],
  ['Household 6', '0.075000000', 'https://explorer.solana.com/tx/HNwgqNTSk7brA1qp34psBv7AdDrEXhLJQtagBwfkUrc2KMVfzy11Cs4SyVwHL1L39N7w1n7yC8smr78MnKuCzCJ?cluster=devnet'],
  ['Household 7', '0.070000000', 'https://explorer.solana.com/tx/h3djZ6iHGyN48uaJuf2J1FjcCNFCNw18osLqmxCzQaAtPEiEYsy5sL4f5wKNky7c4fbz3Mh5cMD8DdpEuDjzPnr?cluster=devnet'],
  ['Household 8', '0.070000000', 'https://explorer.solana.com/tx/3i4LSR9z6oyFnczCXw4XeLnxmAFn5kEfRPDermmMfyhg1nMvW7xM2SE48tu4VaVQHZNAF9GaoXfW9ecXr8MkKsHT?cluster=devnet'],
  ['Household 9', '0.065000000', 'https://explorer.solana.com/tx/2rLADwtF94fnJc5duRAT6fMUJf4ukaF3hyK22HS2STXyky4e3AwwJ1r7rds7tKAh9ueHX5TgaBWxGQ6jLM8XgT3J?cluster=devnet'],
  ['Household 10', '0.065000000', 'https://explorer.solana.com/tx/2zN8LdUzByUkbyUPJQTUdENq3ezi6xCC3LZ9azVpBb8t6T7UA48uUJzXUMA8v5DXE19aYJpMqtoJAunwFxSzPZmk?cluster=devnet'],
  ['Supporter 1', '0.050000000', 'https://explorer.solana.com/tx/3rYAiVDokxF3wWEztNBJx6ybS8eJY2QNiQUxLtwdZeBRPCJrvnJJTefKjzEGSSQFKJ9D1iKhgKJsPUbbqfC6uXmA?cluster=devnet'],
  ['Supporter 2', '0.040000000', 'https://explorer.solana.com/tx/4EatTtgRFrNbSL54Bv4cxpYryxHwBZoVq1uMWU9cUYuYT7D4w7btrKhotpsWTfpLLzjnxZs1scWJ87YXKfqbj5Z9?cluster=devnet'],
];
