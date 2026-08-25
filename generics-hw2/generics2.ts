// Завдання 1: Дженерик в інтерфейсі

interface Result<T> {
  success: boolean;
  data: T;
  timestamp: Date;
}

const stringResult: Result<string> = {
  success: true,
  data: "ok",
  timestamp: new Date(),
};

const numbersResult: Result<number[]> = {
  success: false,
  data: [1, 2, 3],
  timestamp: new Date(),
};

// Завдання 2: Відповідь API

interface ApiResponse<T> {
  status: "success" | "error";
  data: T;
}

interface User {
  id: number;
  email: string;
}

interface Post {
  id: number;
  title: string;
}

const userResponse: ApiResponse<User> = {
  status: "success",
  data: { id: 1, email: "a@test.com" },
};

const postsResponse: ApiResponse<Post[]> = {
  status: "error",
  data: [],
};

// userResponse.data → User, postsResponse.data → Post[] (не any)
// const bad: ApiResponse<User> = { status: "oops", data: null };
// > TS2322: Type '"oops"' is not assignable to type '"success" | "error"'.

// Завдання 3: Дженерик у класі

class Queue<T> {
  private items: T[] = [];

  enqueue(item: T): void {
    this.items.push(item);
  }

  dequeue(): T | undefined {
    return this.items.shift();
  }

  size(): number {
    return this.items.length;
  }
}

const q = new Queue<string>();
q.enqueue("a");
q.enqueue("b");
q.dequeue(); // "a"
q.size(); // 1

// q.enqueue(42);
// > TS2345: Argument of type 'number' is not assignable to parameter of type 'string'.

// Завдання 4: Обгортка, що зберігає тип

async function withLogging<T>(name: string, fn: () => Promise<T>): Promise<T> {
  console.log(`Початок: ${name}`);
  const result = await fn();
  console.log(`Готово: ${name}`);
  return result;
}

async function fetchUser(): Promise<User> {
  return { id: 1, email: "inna@test.com" };
}

async function fetchPosts(): Promise<Post[]> {
  return [
    { id: 1, title: "Перший пост" },
    { id: 2, title: "Другий пост" },
  ];
}

async function demo(): Promise<void> {
  const user = await withLogging("fetchUser", () => fetchUser());
  // user: User
  const posts = await withLogging("fetchPosts", () => fetchPosts());
  // posts: Post[]
  console.log(user.email, posts.length);
}

void demo();

// Завдання 5: Знайдіть зайве

// А — дженерик тут зайвий: T нічого не обмежує і ніде не використовується осмислено.
// Функція однаково працює з будь-яким значенням, тому достатньо звичайного параметра:
function logValue(value: unknown): void {
  console.log(value);
}

// Б — дженерик брехливий: JSON.parse повертає any, функція нічого не перевіряє,
// а просто обіцяє компілятору «повір, там User». Це замаскований каст.
// Чесне виправлення — повертати unknown:
function parseJson(json: string): unknown {
  return JSON.parse(json);
}

// const user = parseJson<User>('{"id": 1}');
// > TS2558: Expected 0 type arguments, but got 1.
// Тепер тип треба перевіряти в рантаймі, а не обіцяти компілятору.
