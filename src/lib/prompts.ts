import type { Relationship } from './relationships'

interface Question {
  text: string
  /** Leave out when the question suits anyone. */
  for?: Relationship[]
}

const PARENTS: Relationship[] = ['mother', 'father']
const GRANDPARENTS: Relationship[] = ['grandmother', 'grandfather']

export const QUESTIONS: Question[] = [
  // Anyone
  { text: 'What is a memory from your childhood that still makes you smile?' },
  { text: 'Tell me about the house you grew up in. What did it look like? What do you remember most?' },
  { text: 'What is your favourite memory of a festival or celebration? What made it special?' },
  { text: 'What did you dream of becoming when you were young?' },
  { text: 'Tell me about a teacher or mentor who changed your life.' },
  { text: 'What was the hardest period of your life, and what got you through it?' },
  { text: 'What is the most beautiful place you have ever been to?' },
  { text: 'What advice would you give to your younger self?' },
  { text: 'What is a small, ordinary moment you would happily live again?' },
  { text: 'What are you most proud of that hardly anyone knows about?' },
  { text: 'Is there a song that takes you straight back to a moment in your life? What happened?' },
  { text: 'Is there anything you have always wanted to tell me but never found the right moment?' },

  // Parents
  { text: 'How did you two meet? What was your first impression?', for: PARENTS },
  { text: 'What do you remember about the day I was born?', for: PARENTS },
  { text: 'What is something you sacrificed for your children that you never told them about?', for: PARENTS },
  { text: 'Tell me about your own parents. What were they like when you were small?', for: PARENTS },
  { text: 'What surprised you most about becoming a parent?', for: PARENTS },
  { text: 'What is a recipe you know by heart, and who taught it to you?', for: PARENTS },
  { text: 'What medicines do you take every day, and who is your main doctor?', for: [...PARENTS, ...GRANDPARENTS] },
  { text: 'If I ever needed your important papers, where would I find them?', for: [...PARENTS, ...GRANDPARENTS] },

  // Grandparents
  { text: 'What was your neighbourhood like when you were a child?', for: GRANDPARENTS },
  { text: 'How did you fall in love?', for: GRANDPARENTS },
  { text: 'What was my mother or father like as a child?', for: GRANDPARENTS },
  { text: 'What is a tradition from your childhood that you wish we had kept?', for: GRANDPARENTS },
  { text: 'What did your first job teach you?', for: GRANDPARENTS },
  { text: 'What has changed most in the world since you were young?', for: GRANDPARENTS },
  { text: 'What stories did your own grandparents tell you?', for: GRANDPARENTS },
  { text: 'What do you hope our family always remembers?', for: GRANDPARENTS },

  // Partner
  { text: 'What do you remember about the first time we met?', for: ['partner'] },
  { text: 'When did you first know this was something real?', for: ['partner'] },
  { text: 'What is an ordinary day with me that you would live again?', for: ['partner'] },
  { text: 'What is something about you that took you a while to tell me?', for: ['partner'] },
  { text: 'What has our time together taught you about yourself?', for: ['partner'] },
  { text: 'Which trip or adventure of ours do you think about most?', for: ['partner'] },
  { text: 'What was your life like just before I came into it?', for: ['partner'] },
  { text: 'What are you most looking forward to for us?', for: ['partner'] },

  // Siblings
  { text: 'What is your earliest memory of the two of us?', for: ['sibling'] },
  { text: 'What did we get away with that nobody ever found out about?', for: ['sibling'] },
  { text: 'What was home like from your side, growing up?', for: ['sibling'] },
  { text: 'Which family story do you tell differently from everyone else?', for: ['sibling'] },
  { text: 'When did you feel proudest to be my sibling?', for: ['sibling'] },
  { text: 'What is something you never told me about those years?', for: ['sibling'] },
  { text: 'What is a smell or a song that takes you straight back to our childhood?', for: ['sibling'] },
  { text: 'What do you hope we are still doing together when we are old?', for: ['sibling'] },

  // Friends
  { text: 'What do you remember about the day we met?', for: ['friend'] },
  { text: 'What is your favourite story about the two of us?', for: ['friend'] },
  { text: 'When did you realise we were going to be good friends?', for: ['friend'] },
  { text: 'What was going on in your life that I did not know about at the time?', for: ['friend'] },
  { text: 'What is a night out or a trip of ours that you still laugh about?', for: ['friend'] },
  { text: 'What has being friends taught you?', for: ['friend'] },
  { text: 'What is something about your childhood I have never asked you about?', for: ['friend'] },
  { text: 'What would you want me to remember about this time in our lives?', for: ['friend'] },
]

export function questionsFor(relationship?: string | null): string[] {
  return QUESTIONS
    .filter(q => !q.for || q.for.some(r => r === relationship))
    .map(q => q.text)
}

/** Picks a question that suits everyone in the list, avoiding the ones given. */
export function pickQuestion(
  relationships: (string | null | undefined)[],
  avoid: string[] = []
): string {
  const lists = (relationships.length ? relationships : [null]).map(questionsFor)
  const shared = lists[0].filter(q => lists.every(list => list.includes(q)))
  // For a single person, prefer the questions written for their relationship.
  const generic = questionsFor(null)
  const specific = shared.filter(q => !generic.includes(q))
  const fresh = (list: string[]) => list.filter(q => !avoid.includes(q))

  const pool =
    fresh(specific).length > 0 && Math.random() < 0.6 ? fresh(specific)
      : fresh(shared).length > 0 ? fresh(shared)
        : shared
  return pool[Math.floor(Math.random() * pool.length)]
}
