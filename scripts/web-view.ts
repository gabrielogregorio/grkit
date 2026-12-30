// Runs code in the page of GRKit on the connected phone, through the WebView debugger.
import { execFileSync } from 'node:child_process';
import { z } from 'zod';

const Pages = z.tuple([z.object({ webSocketDebuggerUrl: z.string() })]).rest(z.unknown());
const Failure = z.object({ text: z.string(), exception: z.object({ description: z.string().optional() }).optional() });
// "value" is missing when the function returns nothing.
const Answer = z.object({
  id: z.number(),
  result: z.object({
    result: z.object({ value: z.unknown().optional() }).optional(),
    exceptionDetails: Failure.optional(),
  }),
});
const Refused = z.object({ id: z.number(), error: z.object({ message: z.string() }) });
const Thrown = z.object({
  method: z.literal('Runtime.exceptionThrown'),
  params: z.object({ exceptionDetails: Failure }),
});
const Logged = z.object({
  method: z.literal('Runtime.consoleAPICalled'),
  params: z.object({
    type: z.literal('error'),
    args: z.array(z.object({ description: z.string().optional(), value: z.unknown().optional() })),
  }),
});
const Message = z.union([Answer, Refused, Thrown, Logged]);
type Result = z.infer<typeof Answer>['result'];

const ANSWER_SECONDS = 20;

interface Request {
  readonly method: string;
  readonly resolve: (result: Result) => void;
  readonly reject: (error: Error) => void;
  readonly limit: NodeJS.Timeout;
}

export function adb(...parts: readonly string[]): string {
  return execFileSync('adb', parts, { encoding: 'utf8' }).trim();
}

const describe = ({ exception, text }: z.infer<typeof Failure>) => exception?.description ?? text;

export class WebViewPage {
  /** Script errors and console errors since the list was last emptied. */
  readonly problems: string[] = [];
  private readonly socket: WebSocket;
  private readonly waiting = new Map<number, Request>();
  private counter = 0;

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener('message', ({ data }) => this.receive(String(data)));
  }

  static async connect(port: number): Promise<WebViewPage> {
    const [page] = Pages.parse(await (await fetch(`http://127.0.0.1:${port}/json`)).json());
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve);
      socket.addEventListener('error', () => reject(new Error('the WebView refused the connection')));
    });

    return new WebViewPage(socket);
  }

  close(): void {
    this.socket.close();
  }

  private receive(text: string): void {
    const raw: unknown = JSON.parse(text);
    const { data: message } = Message.safeParse(raw);
    if (!message) {
      // Other events of the debugger are not used, but an answer in an unknown shape must not leave the test waiting.
      if (typeof raw === 'object' && raw !== null && 'id' in raw) {
        this.problems.push(`answer not understood: ${text.slice(0, 200)}`);
      }

      return;
    }
    if ('id' in message) {
      const request = this.waiting.get(message.id);
      if (!request) {
        return;
      }
      this.waiting.delete(message.id);
      clearTimeout(request.limit);
      if ('error' in message) {
        request.reject(new Error(`${request.method}: ${message.error.message}`));
      } else {
        request.resolve(message.result);
      }
    } else if (message.method === 'Runtime.exceptionThrown') {
      this.problems.push(describe(message.params.exceptionDetails));
    } else {
      this.problems.push(message.params.args.map((part) => part.description ?? String(part.value)).join(' '));
    }
  }

  send(method: string, params: Readonly<Record<string, unknown>> = {}): Promise<Result> {
    return new Promise((resolve, reject) => {
      this.counter += 1;
      const id = this.counter;
      const limit = setTimeout(() => {
        this.waiting.delete(id);
        reject(new Error(`no answer to ${method} in ${ANSWER_SECONDS} s`));
      }, ANSWER_SECONDS * 1000);
      this.waiting.set(id, { method, resolve, reject, limit });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  /** Runs the function inside the page. It sees only its arguments and the page, never this script. */
  async run<A extends readonly unknown[], T>(action: (...values: A) => T | Promise<T>, ...values: A): Promise<T> {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
      expression: `(${action.toString()})(...${JSON.stringify(values)})`,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (exceptionDetails) {
      throw new Error(describe(exceptionDetails));
    }

    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the page answers with what the function returned
    return result?.value as T;
  }
}
