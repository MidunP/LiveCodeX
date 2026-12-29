declare module "express" {
  export interface Request {
    id?: string;
    user?: any;
    clerkId?: string;
    params: Record<string, string>;
    query: Record<string, any>;
    body: any;
    headers: Record<string, string | string[] | undefined>;
    method: string;
    path: string;
    originalUrl: string;
    ip?: string;
    [key: string]: any;
  }

  export interface Response {
    statusCode: number;
    status(code: number): Response;
    json(body?: any): Response;
    send(body?: any): Response;
    setHeader(name: string, value: string | number | readonly string[]): Response;
    on(event: string, listener: (...args: any[]) => void): Response;
    [key: string]: any;
  }

  export type NextFunction = (err?: any) => void;
  export type RequestHandler = (req: Request, res: Response, next: NextFunction) => any;
  export type ErrorRequestHandler = (err: any, req: Request, res: Response, next: NextFunction) => any;

  export interface Router {
    use(...handlers: any[]): Router;
    get(path: string, ...handlers: any[]): Router;
    post(path: string, ...handlers: any[]): Router;
    put(path: string, ...handlers: any[]): Router;
    patch(path: string, ...handlers: any[]): Router;
    delete(path: string, ...handlers: any[]): Router;
  }

  export interface Express extends Router {
    (req: any, res: any): void;
    set(setting: string, val: any): Express;
    listen(port: number, callback?: () => void): any;
  }

  function express(): Express;
  namespace express {
    function json(options?: any): RequestHandler;
    function urlencoded(options?: any): RequestHandler;
    function Router(options?: any): Router;
  }

  export default express;
}

declare module "cors" {
  export default function cors(options?: any): any;
}
