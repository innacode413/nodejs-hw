// ============ Завдання 1: Enum і базова модель ============

enum ItemStatus {
  Available = "доступно",
  Borrowed = "видано",
  Lost = "втрачено",
}

interface LibraryItemData {
  id: number;
  title: string;
  year: number;
  status: ItemStatus;
  internalNote: string;
}

// ============ Завдання 2: Три похідні типи ============

type PublicItem = Omit<LibraryItemData, "internalNote">;
type ItemPreview = Pick<LibraryItemData, "id" | "title">;
type ItemUpdate = Omit<Partial<LibraryItemData>, "id">;

const publicItem: PublicItem = {
  id: 1,
  title: "Дюна",
  year: 1965,
  status: ItemStatus.Available,
};

const preview: ItemPreview = { id: 1, title: "Дюна" };

const update: ItemUpdate = {
  title: "Дюна: Месія",
  year: 1969,
  status: ItemStatus.Borrowed,
  internalNote: "клієнт — Інна",
};

// ============ Завдання 3: Абстрактний клас ============

abstract class LibraryItem {
  constructor(protected readonly title: string, protected readonly year: number) {}

  #status: ItemStatus = ItemStatus.Available;

  get status(): ItemStatus {
    return this.#status;
  }

  borrow(): void {
    if (this.#status === ItemStatus.Borrowed) {
      console.log(`"${this.title}" уже видано`);
      return;
    }
    this.#status = ItemStatus.Borrowed;
  }

  abstract describe(): string;
}

// new LibraryItem("Книга", 2000);
// > TS2511: Cannot create an instance of an abstract class.

// ============ Завдання 5: Searchable ============

interface Searchable {
  matches(query: string): boolean;
}

// ============ Завдання 4: Два нащадки ============

class Book extends LibraryItem implements Searchable {
  constructor(title: string, year: number, public readonly author: string) {
    super(title, year);
  }

  describe(): string {
    return `Книга: ${this.title} (${this.year}), автор ${this.author}`;
  }

  matches(query: string): boolean {
    const q = query.toLowerCase();
    return (
      this.title.toLowerCase().includes(q) ||
      this.author.toLowerCase().includes(q)
    );
  }
}

class Magazine extends LibraryItem {
  constructor(title: string, year: number, public readonly issueNumber: number) {
    super(title, year);
  }

  describe(): string {
    return `Журнал: ${this.title}, випуск №${this.issueNumber}`;
  }
}

// ============ Завдання 6: Поліморфізм ============

const items: LibraryItem[] = [
  new Book("Дюна", 1965, "Френк Герберт"),
  new Book("1984", 1949, "Джордж Орвелл"),
  new Magazine("Наука і техніка", 2024, 7),
];

console.log("=== Каталог ===");
for (const item of items) {
  console.log(item.describe());
}

console.log("\n=== Пошук (Searchable) ===");
const dune = items[0] as Book;
console.log("matches('герб') ->", dune.matches("герб"));
console.log("matches('ДЮНА') ->", dune.matches("ДЮНА"));
console.log("matches('котяра') ->", dune.matches("котяра"));

console.log("\n=== borrow ===");
dune.borrow();
console.log(`Після borrow: ${dune.status}`);
dune.borrow();

console.log("\n=== ItemUpdate застосовано до publicItem (omit обов'язковості) ===");
console.log(update.title, update.year, update.status, update.internalNote);
