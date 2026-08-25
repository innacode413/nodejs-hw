// Завдання 1: Останній елемент

function getLast<T>(arr: T[]): T | undefined {
  return arr[arr.length - 1];
}

const n = getLast([1, 2, 3]);    // number | undefined
const s = getLast(["a", "b"]);   // string | undefined
const e = getLast([]);           // undefined

// Завдання 2: Обгортка в масив

function wrapInArray<T>(value: T): T[] {
  return [value];
}

const a = wrapInArray(5);         // number[]
const b = wrapInArray("hello");   // string[]

// Завдання 3: Дві комірки

// Спочатку з одним параметром типу — компілятор не дає змішувати типи:
// function swap<T>(a: T, b: T): [T, T] { return [b, a]; }
// const r = swap("Аліна", 26);
// > TS2345: Argument of type 'number' is not assignable to parameter of type 'string'.
// T виводиться як string (перший аргумент), тому 26 (number) не підходить.

function swap<A, B>(a: A, b: B): [B, A] {
  return [b, a];
}

const r = swap("Аліна", 26); // [number, string]

// Завдання 4: Полагодьте функцію
//
// Проблема: transform: (item: T) => T змушує повертати той самий тип T,
// а в прикладі number перетворюється на string. Рішення — додати другий тип R.

function filterAndTransform<T, R>(
  arr: T[],
  predicate: (item: T) => boolean,
  transform: (item: T) => R,
): R[] {
  return arr.filter(predicate).map(transform);
}

const result = filterAndTransform(
  [1, 2, 3, 4],
  (n) => n % 2 === 0,
  (n) => `Число: ${n}`,
); // result: string[]

// Завдання 5: Обмеження

function printId<T extends { id: number }>(obj: T): T {
  console.log(obj.id);
  return obj;
}

const user = printId({ id: 1, email: "a@test.com" });
user.email; // працює, тип збережено

// printId({ name: "Alice" });
// > TS2353: Object literal may only specify known properties,
//   and 'name' does not exist in type '{ id: number; }'.

// printId({ id: "abc" });
// > TS2322: Type 'string' is not assignable to type 'number'.
