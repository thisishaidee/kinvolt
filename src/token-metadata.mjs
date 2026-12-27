// Token metadata URI used when creating a Kinvolt campaign pool.
// Override with TOKEN_METADATA_URI when metadata is hosted elsewhere.
export const DEFAULT_TOKEN_METADATA_URI =
  'https://raw.githubusercontent.com/thisishaidee/kinvolt/main/token-metadata.json'

export const TOKEN_METADATA_URI =
  process.env.TOKEN_METADATA_URI?.trim() || DEFAULT_TOKEN_METADATA_URI
