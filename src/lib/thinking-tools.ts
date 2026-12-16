// Global Roots Thinking Tools™ - generated from global-roots-thinking-tools.md (Grok build), 2026-12-16.
export interface ThinkingStep {
  letter: string;
  word: string;
  phrase: string;
  gesture: string;
}
export interface ThinkingTool {
  name: string;
  domain: string;
  subtitle: string;
  chant: string;
  steps: ThinkingStep[];
  note: string;
  say: string;
  starter: boolean;
}
export const THINKING_TOOLS: ThinkingTool[] = [
  {
    name: "ROOTS",
    domain: "Universal",
    subtitle: "Our way to think and learn.",
    chant: "Teacher: “Roots, roots, ready to grow!” Children: “Ready, observe, open, try, share!”",
    steps: [
      {
        letter: "R",
        word: "Ready",
        phrase: "Body still, brain on.",
        gesture: "Hands on knees, sit tall",
      },
      {
        letter: "O",
        word: "Observe",
        phrase: "I look, listen, and notice.",
        gesture: "Hand above eyes, then cup an ear",
      },
      {
        letter: "O",
        word: "Open",
        phrase: "I ask a question.",
        gesture: "Hands open, palms up",
      },
      {
        letter: "T",
        word: "Try",
        phrase: "I take one brave step.",
        gesture: "One small step, or palm to fist",
      },
      {
        letter: "S",
        word: "Share",
        phrase: "I tell what I learned.",
        gesture: "Hands offer forward",
      },
    ],
    note: "ROOTS slows the rush to a “right answer.” Use it to open a lesson, help a stuck child, or close a center. It takes two to six minutes. No extra materials. Model one real moment (“I notice the block tower leans”) rather than reciting all five letters in the abstract. For ages 3–4, teach one letter a day the first week, with the gesture, then string the chant.",
    say: "“Before we answer, we use our ROOTS. Ready. Observe. What do you notice?”",
    starter: true,
  },
  {
    name: "COUNT",
    domain: "Mathematics",
    subtitle: "How we think with numbers.",
    chant:
      "Teacher: “Count, count, what do we do?” Children: “Count, organize, use, notice, tell!”",
    steps: [
      {
        letter: "C",
        word: "Count",
        phrase: "I count each one time.",
        gesture: "Tap finger on palm",
      },
      {
        letter: "O",
        word: "Organize",
        phrase: "I sort, line up, or group.",
        gesture: "Palms parallel, “line them up”",
      },
      {
        letter: "U",
        word: "Use",
        phrase: "I use fingers, cubes, or a chart.",
        gesture: "Wiggle fingers",
      },
      {
        letter: "N",
        word: "Notice",
        phrase: "I look for a pattern.",
        gesture: "Point to your eye",
      },
      {
        letter: "T",
        word: "Tell",
        phrase: "I say the answer and how I know.",
        gesture: "Hand moves from mouth outward",
      },
    ],
    note: "COUNT works for how many, compare, pattern, and simple add or take away. “Organize” is the step children skip — lining up or grouping prevents double-counting. “Use” means a tool they can touch, not a worksheet trick. “Tell” asks for one reason, not a long explanation.",
    say: "“Don’t just shout a number. Count, organize, then tell me how you know.”",
    starter: true,
  },
  {
    name: "GROW",
    domain: "Science",
    subtitle: "How we think like scientists.",
    chant: "Teacher: “Grow, grow, curious minds!” Children: “Get curious, reach, observe, wonder!”",
    steps: [
      {
        letter: "G",
        word: "Get curious",
        phrase: "What do I wonder?",
        gesture: "Finger on cheek",
      },
      {
        letter: "R",
        word: "Reach",
        phrase: "I explore with safe hands.",
        gesture: "Hands reach, then soften",
      },
      {
        letter: "O",
        word: "Observe",
        phrase: "I watch what changes.",
        gesture: "Hands make a spyglass",
      },
      {
        letter: "W",
        word: "Wonder",
        phrase: "I say what I noticed.",
        gesture: "Hands blossom open",
      },
    ],
    note: "Start from curiosity, not from “guess the answer I want.” A careful idea (“I think the ice will melt by the window”) belongs inside Get curious at Level 3, after children have learned to notice. Reach means a safety plan: what we may touch, smell, or only look at. Observe is about change — before and after, same and different. Wonder closes with evidence a child can point to.",
    say: "“Scientists don’t have to be right first. They get curious, reach carefully, and tell what they actually saw.”",
    starter: true,
  },
  {
    name: "BUILD",
    domain: "Engineering",
    subtitle: "How we solve a problem and make it stronger.",
    chant:
      "Teacher: “Build, build, make it strong!” Children: “Begin, use, invent, look, develop!”",
    steps: [
      {
        letter: "B",
        word: "Begin",
        phrase: "I name the problem.",
        gesture: "Hands frame a box",
      },
      {
        letter: "U",
        word: "Use",
        phrase: "I say or sketch a plan.",
        gesture: "Draw a square in the air",
      },
      {
        letter: "I",
        word: "Invent",
        phrase: "I build with care.",
        gesture: "Fists stack",
      },
      {
        letter: "L",
        word: "Look",
        phrase: "I test if it works.",
        gesture: "Hand shades eyes",
      },
      {
        letter: "D",
        word: "Develop",
        phrase: "I change one thing and try again.",
        gesture: "Turn one hand: “again”",
      },
    ],
    note: "BUILD is a problem-solving loop, not free play with a new name — though play can come first. Keep the problem kind and concrete (“the toy slides off the ramp,” “the den falls”). Develop means change one thing so children can tell what helped. Do not require a perfect sketch from a 3-year-old; words, a quick drawing, or a choice of materials all count as a plan.",
    say: "“Name the problem before you grab every block. Then test. Then change one thing.”",
    starter: true,
  },
  {
    name: "CODE",
    domain: "Coding and robotics",
    subtitle: "How we think in steps.",
    chant: "Teacher: “Code, code, step by step!” Children: “Choose, order, debug, explore!”",
    steps: [
      {
        letter: "C",
        word: "Choose",
        phrase: "I pick what it should do.",
        gesture: "Point forward to a “goal”",
      },
      {
        letter: "O",
        word: "Order",
        phrase: "I put the steps in a line.",
        gesture: "Count 1–2–3 on fingers in a line",
      },
      {
        letter: "D",
        word: "Debug",
        phrase: "I find the mix-up and fix it.",
        gesture: "Make an X, then a check",
      },
      {
        letter: "E",
        word: "Explore",
        phrase: "I try a new path.",
        gesture: "Two hands show two paths",
      },
    ],
    note: "CODE is for sequences: a story order, a robot path, a dance, a Beebot-style route, or a teacher-mediated app. “Debug” is a power word. Teach it as “find the oops.” Children should say the goal before they touch the robot or the cards. One poster covers both coding and robotics so the wall does not grow a second, competing routine. Technology devices that are not step-based use TOOL instead.",
    say: "“Tell me the job first. Then the steps. If it misses, we debug — we don’t mash buttons.”",
    starter: true,
  },
  {
    name: "CALM",
    domain: "Social-emotional learning",
    subtitle: "How we care for feelings.",
    chant: "Teacher: “Calm, calm, we can try.” Children: “Check, ask, listen, make peace.”",
    steps: [
      {
        letter: "C",
        word: "Check",
        phrase: "How does my body feel?",
        gesture: "Hands on heart or belly",
      },
      {
        letter: "A",
        word: "Ask",
        phrase: "What feeling is this?",
        gesture: "Hand on heart, then temple",
      },
      {
        letter: "L",
        word: "Listen",
        phrase: "I pick a calm tool.",
        gesture: "Hand behind ear",
      },
      {
        letter: "M",
        word: "Make peace",
        phrase: "I use kind words or kind actions.",
        gesture: "Hands together, then open toward a friend",
      },
    ],
    note: "CALM is a body-first routine, not a demand to “stop crying.” Check and Ask can happen while a feeling is still big. Listen means choose one classroom tool you have actually taught (flower breath, water, quiet corner, squeeze a cloth, ask a teacher). Make peace is repair: a word, a helping action, or space and a later try. Never force an apology. Keep this poster visually quieter than the others.",
    say: "“Your feeling can stay. We check the body, name it, and pick one calm tool.”",
    starter: true,
  },
  {
    name: "VOICE",
    domain: "Language & Communication",
    subtitle: "We use voices and ears to grow an idea together.",
    chant: "",
    steps: [
      {
        letter: "V",
        word: "Voice",
        phrase: "I say my idea so others can hear it.",
        gesture: "",
      },
      {
        letter: "O",
        word: "Open",
        phrase: "I open my ears and look at the speaker.",
        gesture: "",
      },
      {
        letter: "I",
        word: "Invite",
        phrase: "I make room for a friend to talk.",
        gesture: "",
      },
      {
        letter: "C",
        word: "Connect",
        phrase: "I link my words to theirs.",
        gesture: "",
      },
      {
        letter: "E",
        word: "Exchange",
        phrase: "I take a turn and keep it kind.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "READ",
    domain: "Literacy",
    subtitle:
      "Pictures, sounds, and meaning. This fits read-aloud and early print, not only independent reading.",
    chant: "",
    steps: [
      {
        letter: "R",
        word: "Read",
        phrase: "I read the pictures and the words I know.",
        gesture: "",
      },
      {
        letter: "E",
        word: "Echo",
        phrase: "I echo a sound, a word, or a pattern.",
        gesture: "",
      },
      {
        letter: "A",
        word: "Ask",
        phrase: "I ask what is happening.",
        gesture: "",
      },
      {
        letter: "D",
        word: "Describe",
        phrase: "I tell the story or what I learned.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "HOLA",
    domain: "Spanish",
    subtitle:
      "The tool name is the greeting. The four coaching words are English so any teacher can use them while the vocabulary is in Spanish. Children hear, try, link, and repeat. Do not turn the acronym into a second, conflicting Spanish acronym.",
    chant: "",
    steps: [
      {
        letter: "H",
        word: "Hear",
        phrase: "I listen to the Spanish word.",
        gesture: "",
      },
      {
        letter: "O",
        word: "Open",
        phrase: "I open my mouth and try the sound.",
        gesture: "",
      },
      {
        letter: "L",
        word: "Link",
        phrase: "I match it to a picture, object, or action.",
        gesture: "",
      },
      {
        letter: "A",
        word: "Again",
        phrase: "I say it once more, often with a friend.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "TOOL",
    domain: "Technology",
    subtitle:
      "Cameras, audio recorders, simple apps, light tables, and other classroom tools. Robots and step-by-step commands stay on CODE.",
    chant: "",
    steps: [
      {
        letter: "T",
        word: "Think",
        phrase: "What job am I trying to do?",
        gesture: "",
      },
      {
        letter: "O",
        word: "Open",
        phrase: "I choose the tool that fits the job.",
        gesture: "",
      },
      {
        letter: "O",
        word: "Operate",
        phrase: "I use it with gentle, safe hands.",
        gesture: "",
      },
      {
        letter: "L",
        word: "Leave",
        phrase: "I close it and leave it ready for the next friend.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "SPARK",
    domain: "Artificial Intelligence",
    subtitle:
      "For ages 3–6 this is teacher-mediated. Children do not need accounts, and they are not left alone with a chatbot. The teacher may model “asking a helper.” The child decides what to keep.",
    chant: "",
    steps: [
      {
        letter: "S",
        word: "Say",
        phrase: "I say what help I want.",
        gesture: "",
      },
      {
        letter: "P",
        word: "Pause",
        phrase: "I stop and think about the answer.",
        gesture: "",
      },
      {
        letter: "A",
        word: "Add",
        phrase: "I add my own idea.",
        gesture: "",
      },
      {
        letter: "R",
        word: "Review",
        phrase: "I check: is it kind, and does it match what I know?",
        gesture: "",
      },
      {
        letter: "K",
        word: "Keep",
        phrase: "The thinking I keep is mine.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "PLACE",
    domain: "Social Studies",
    subtitle: "Family, classroom, neighborhood, and the wider world. Start where children stand.",
    chant: "",
    steps: [
      {
        letter: "P",
        word: "People",
        phrase: "Who is here, and what do they do?",
        gesture: "",
      },
      {
        letter: "L",
        word: "Land",
        phrase: "What does this place look like?",
        gesture: "",
      },
      {
        letter: "A",
        word: "Actions",
        phrase: "How do people help here?",
        gesture: "",
      },
      {
        letter: "C",
        word: "Community",
        phrase: "How do we belong?",
        gesture: "",
      },
      {
        letter: "E",
        word: "Explore",
        phrase: "What else can we learn about this place?",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "WEAVE",
    domain: "Culture",
    subtitle:
      "Welcome a tradition. Do not ask a child to perform their culture. Families choose what to share. The tool is for respectful curiosity.",
    chant: "",
    steps: [
      {
        letter: "W",
        word: "Welcome",
        phrase: "I greet a tradition with respect.",
        gesture: "",
      },
      {
        letter: "E",
        word: "Explore",
        phrase: "I look and listen before I decide.",
        gesture: "",
      },
      {
        letter: "A",
        word: "Ask",
        phrase: "I use kind, curious questions.",
        gesture: "",
      },
      {
        letter: "V",
        word: "Value",
        phrase: "I honor many ways of living.",
        gesture: "",
      },
      {
        letter: "E",
        word: "Express",
        phrase: "I share what is shared, and what is special, with care.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "MOVE",
    domain: "Physical Development",
    subtitle: "",
    chant: "",
    steps: [
      {
        letter: "M",
        word: "Move",
        phrase: "I use my whole body.",
        gesture: "",
      },
      {
        letter: "O",
        word: "Own",
        phrase: "I keep my own space so friends stay safe.",
        gesture: "",
      },
      {
        letter: "V",
        word: "Vary",
        phrase: "I change speed, level, or direction.",
        gesture: "",
      },
      {
        letter: "E",
        word: "Enjoy",
        phrase: "I play, rest, and try again.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "WELL",
    domain: "Health",
    subtitle:
      "Concrete and shame-free. Never comment on a child’s body size or what their family can afford.",
    chant: "",
    steps: [
      {
        letter: "W",
        word: "Wash",
        phrase: "I wash hands and care for my body.",
        gesture: "",
      },
      {
        letter: "E",
        word: "Eat",
        phrase: "I eat foods that help me grow.",
        gesture: "",
      },
      {
        letter: "L",
        word: "Listen",
        phrase: "I notice thirst, rest, and bathroom needs.",
        gesture: "",
      },
      {
        letter: "L",
        word: "Live",
        phrase: "I play and rest so my body has energy.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "MAKE",
    domain: "Art",
    subtitle: "",
    chant: "",
    steps: [
      {
        letter: "M",
        word: "Make",
        phrase: "I start with an idea.",
        gesture: "",
      },
      {
        letter: "A",
        word: "Add",
        phrase: "I add color, line, shape, or texture.",
        gesture: "",
      },
      {
        letter: "K",
        word: "Keep",
        phrase: "I keep trying if I want to change it.",
        gesture: "",
      },
      {
        letter: "E",
        word: "Explain",
        phrase: "I show what my art means.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "BEAT",
    domain: "Music",
    subtitle: "",
    chant: "",
    steps: [
      {
        letter: "B",
        word: "Breathe",
        phrase: "I listen before I join.",
        gesture: "",
      },
      {
        letter: "E",
        word: "Echo",
        phrase: "I copy the pattern.",
        gesture: "",
      },
      {
        letter: "A",
        word: "Add",
        phrase: "I add my voice or my body.",
        gesture: "",
      },
      {
        letter: "T",
        word: "Together",
        phrase: "We make music as a group.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "STEPS",
    domain: "Life Skills",
    subtitle: "Dressing, snack, cleanup, handwashing, and classroom jobs.",
    chant: "",
    steps: [
      {
        letter: "S",
        word: "See",
        phrase: "I see the job.",
        gesture: "",
      },
      {
        letter: "T",
        word: "Take",
        phrase: "I take one small step.",
        gesture: "",
      },
      {
        letter: "E",
        word: "Effort",
        phrase: "I try before I quit.",
        gesture: "",
      },
      {
        letter: "P",
        word: "Put",
        phrase: "I put things away.",
        gesture: "",
      },
      {
        letter: "S",
        word: "Say",
        phrase: "I say what I did, and thank a helper if I had one.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "EARTH",
    domain: "Environmental Education",
    subtitle: "",
    chant: "",
    steps: [
      {
        letter: "E",
        word: "Explore",
        phrase: "I notice the living world.",
        gesture: "",
      },
      {
        letter: "A",
        word: "Act",
        phrase: "I use gentle hands and quiet feet.",
        gesture: "",
      },
      {
        letter: "R",
        word: "Respect",
        phrase: "Living things have needs.",
        gesture: "",
      },
      {
        letter: "T",
        word: "Tend",
        phrase: "I help care for a plant, a garden, or a habitat.",
        gesture: "",
      },
      {
        letter: "H",
        word: "Help",
        phrase: "I leave the place better than I found it.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "COIN",
    domain: "Financial Literacy",
    subtitle:
      "Use classroom tokens, play coins, or real coins only in a planned lesson. Never tie the lesson to what a family has or does not have. Needs and wants stay concrete: “the cup of water” versus “a second sticker.”",
    chant: "",
    steps: [
      {
        letter: "C",
        word: "Count",
        phrase: "I count what we have.",
        gesture: "",
      },
      {
        letter: "O",
        word: "Options",
        phrase: "I tell a need from a want.",
        gesture: "",
      },
      {
        letter: "I",
        word: "Imagine",
        phrase: "I picture a saving goal.",
        gesture: "",
      },
      {
        letter: "N",
        word: "Notice",
        phrase: "I notice when we save, spend, or share.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
  {
    name: "IDEA",
    domain: "Entrepreneurship",
    subtitle:
      "A helpful idea for real people in the classroom or neighborhood. Not a contest, and not “who sold the most.”",
    chant: "",
    steps: [
      {
        letter: "I",
        word: "Imagine",
        phrase: "I imagine a way to help.",
        gesture: "",
      },
      {
        letter: "D",
        word: "Design",
        phrase: "I make a simple plan.",
        gesture: "",
      },
      {
        letter: "E",
        word: "Explain",
        phrase: "I tell who it helps and why.",
        gesture: "",
      },
      {
        letter: "A",
        word: "Ask",
        phrase: "I listen, improve, and try.",
        gesture: "",
      },
    ],
    note: "",
    say: "",
    starter: false,
  },
];
