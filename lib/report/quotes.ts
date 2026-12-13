export type DailyQuote = {
  text: string
  author: string
  role?: string
}

const QUOTES: DailyQuote[] = [
  {
    text: "The most dangerous phrase in the language is, 'We've always done it this way.'",
    author: "Grace Hopper",
    role: "Computer scientist · US Navy Rear Admiral",
  },
  {
    text: "Premature optimization is the root of all evil.",
    author: "Donald Knuth",
    role: "Computer scientist · The Art of Computer Programming",
  },
  {
    text: "The best way to predict the future is to invent it.",
    author: "Alan Kay",
    role: "Computer scientist · Xerox PARC",
  },
  {
    text: "Simplicity is prerequisite for reliability.",
    author: "Edsger W. Dijkstra",
    role: "Computer scientist · structured programming",
  },
  {
    text: "Talk is cheap. Show me the code.",
    author: "Linus Torvalds",
    role: "Software engineer · Linux and Git",
  },
  {
    text: "Programs must be written for people to read, and only incidentally for machines to execute.",
    author: "Harold Abelson",
    role: "Computer scientist · Structure and Interpretation of Computer Programs",
  },
  {
    text: "The function of good software is to make the complex appear simple.",
    author: "Grady Booch",
    role: "Software engineer · UML",
  },
  {
    text: "We can only see a short distance ahead, but we can see plenty there that needs to be done.",
    author: "Alan Turing",
    role: "Computer scientist · computing pioneer",
  },
  {
    text: "Computer science is no more about computers than astronomy is about telescopes.",
    author: "Edsger W. Dijkstra",
    role: "Computer scientist · structured programming",
  },
  {
    text: "There are only two hard things in Computer Science: cache invalidation and naming things.",
    author: "Phil Karlton",
    role: "Software engineer · Netscape",
  },
  {
    text: "There are two ways to write error-free programs; only the third one works.",
    author: "Alan Perlis",
    role: "Computer scientist · first Turing Award winner",
  },
  {
    text: "The best programs are written so that computing machines can perform them quickly and so that human beings can understand them clearly.",
    author: "Donald Knuth",
    role: "Computer scientist · The Art of Computer Programming",
  },
]

function dayNumber(localDate: string): number {
  const parsed = Date.parse(`${localDate}T12:00:00Z`)
  return Number.isFinite(parsed) ? Math.floor(parsed / 86_400_000) : 0
}

/** Stable per calendar day, so a report can be re-rendered identically. */
export function quoteForDate(localDate: string): DailyQuote {
  const index = Math.abs(dayNumber(localDate)) % QUOTES.length
  return QUOTES[index]!
}

export function allQuotes(): DailyQuote[] {
  return QUOTES.slice()
}
