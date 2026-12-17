export type PushMessage = {
  id: number
  device_id: string
  expo_push_token: string
  title: string
  body: string
  data: Record<string, unknown>
}

export interface PushQueueRepository {
  enqueueDue(now: string): Promise<void>
  claim(limit: number): Promise<PushMessage[]>
  finish(id: number, sent: boolean): Promise<void>
  disableDevice(id: string): Promise<void>
}

type ExpoResponse = { data?: Array<{ status?: string; details?: { error?: string } }> }
export class PushDispatcher {
  constructor(
    private readonly repository: PushQueueRepository,
    private readonly send: (
      messages: Array<Pick<PushMessage, 'expo_push_token' | 'title' | 'body' | 'data'>>,
    ) => Promise<ExpoResponse>,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async runOnce(): Promise<number> {
    await this.repository.enqueueDue(this.now())
    const messages = await this.repository.claim(100)
    if (!messages.length) return 0
    let responses: ExpoResponse
    try {
      responses = await this.send(messages)
    } catch {
      await Promise.all(messages.map((message) => this.repository.finish(message.id, false)))
      return 0
    }
    await Promise.all(
      messages.map(async (message, index) => {
        const ticket = responses.data?.[index]
        const sent = ticket?.status === 'ok'
        if (ticket?.details?.error === 'DeviceNotRegistered')
          await this.repository.disableDevice(message.device_id)
        await this.repository.finish(message.id, sent)
      }),
    )
    return responses.data?.filter((ticket) => ticket.status === 'ok').length ?? 0
  }
}

export function expoSender(
  fetcher: typeof fetch = fetch,
  endpoint = 'https://exp.host/--/api/v2/push/send',
) {
  return async (
    messages: Array<Pick<PushMessage, 'expo_push_token' | 'title' | 'body' | 'data'>>,
  ) => {
    const response = await fetcher(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify(
        messages.map((message) => ({
          to: message.expo_push_token,
          title: message.title,
          body: message.body,
          data: message.data,
          sound: 'default',
        })),
      ),
    })
    if (!response.ok) throw new Error(`Expo push request failed: ${response.status}`)
    return response.json() as Promise<ExpoResponse>
  }
}
