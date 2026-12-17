export class Failure extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message)
  }
}
export function fail(code: number, msg: string): never {
  throw new Failure(code, msg)
}
