/**
 * THE FEELER JOURNAL: every word printed in the interior, exactly as in the build spec (Prototype 3).
 * Scripture is the World English Bible (WEB), public domain.
 */
import type { FeelerSection } from "./plan";

export const BRAND = {
  title: ["Feeler", "Journal"],
  subtitle: "From Spiritual Sensitivity to Spiritual Discernment",
  tagline: "Track what you feel. Record the feedback. Discern the truth.",
  maker: "Dove Expressions · Hear God",
  footer: "FEELER JOURNAL • DOVE EXPRESSIONS",
  titleVerse: { text: "“But solid food is for those who are full grown, who by reason of use have their senses exercised to discern good and evil.”", ref: "Hebrews 5:14 · WEB" },
};

export const INTERIOR_GUIDE = {
  title: "Interior Guide",
  kicker: "For review · not part of the final journal",
  intro: "This file shows Prototype 3 of the complete interior in the margin guidance layout. Prompts live in the left margin of every entry page so the writing space stays open. Every reusable page type appears once so it can be reviewed before the full journal is generated.",
  insideHeading: "What is inside",
  inside: "Front matter: foundational Scriptures, introductory teaching with a new section on Source, Meaning, and Purpose, and instructions. Samples: two completed entries, placed before the guided entry. Tools: Discernment Tracker with a facing Pattern Tracker, and a Season Summary. Guided entry: Record, Brainstorm, Interpretation, Application, Revisit, and a two-page Entry Review. Templates: Recognizing My Patterns and eight reusable continuation pages.",
  specsHeading: "Specifications",
  /** {size} and {cover} are filled in from the current settings. */
  specs: [
    ["Trim", "{size} interior for now, double-sided, undated · cover {cover}"],
    ["Margins", "Binding 0.75 in · outer 0.5 in · top and bottom 0.55 in (spiral or lay-flat safe)"],
    ["Writing lines", "College rule, 9/32 in (7.1 mm) · {lines} lines on a full page · plum #5E2554 at 55%, 0.65 pt, lighter than your Canva pages so handwriting stands out"],
    ["Prompts", "Left margin rail, 0.98 in wide · writing area about 83% of the text block"],
    ["Type", "Great Vibes page titles (echoing the cover script) · Playfair Display ribbons · Lora prompts and teaching · DM Sans labels · Cinzel accent"],
    ["Color", "From your mockup and cover: deep plum #4A183A · ribbon plum #5E2554 · orange #E07B39 · lavender wash #E1DDE2, with your own watercolor corner art in violet, magenta and orange"],
    ["Identifiers", "Page number on the outer edge · Entry No. on the binding side of every entry page"],
  ] as [string, string][],
  openLabel: "Decisions still open",
  open: "Journal size · entries per journal and final page count · binding · one-page or two-page Entry Review · continuation page approach · sample entry details marked for your review.",
};

export const FOUNDATIONS = {
  title: "Foundations",
  kicker: "Scripture for the journey",
  intro: "These passages form the biblical foundation of the Feeler Journal.",
  verses: [
    ["Hebrews 5:14", "“But solid food is for those who are full grown, who by reason of use have their senses exercised to discern good and evil.”", "Discernment is trained through practice."],
    ["Daniel 8:15", "“When I, even I Daniel, had seen the vision, I sought to understand it.”", "Receiving is followed by seeking understanding."],
    ["Daniel 10:12", "“From the first day that you set your heart to understand, and to humble yourself before your God, your words were heard.”", "Humility and a set heart open the way to understanding."],
    ["Hebrews 4:12", "“The word of God is living, and active, and sharper than any two-edged sword, and piercing even to the dividing of soul and spirit.”", "The Word divides what comes from the soul and what comes from the Spirit."],
    ["1 John 4:1", "“Beloved, don’t believe every spirit, but test the spirits, whether they are of God.”", "Every impression is weighed for its source."],
    ["1 Corinthians 12:10", "“To another prophecy; and to another discerning of spirits.”", "Discerning of spirits is a gift of the Spirit to be stewarded and developed."],
    ["John 14:26", "“The Holy Spirit, whom the Father will send in my name, will teach you all things, and will remind you of all that I said to you.”", "The Spirit teaches and brings things to remembrance."],
    ["John 16:13", "“When he, the Spirit of truth, has come, he will guide you into all truth.”", "Understanding is a guided journey into truth."],
    ["James 1:5", "“But if any of you lacks wisdom, let him ask of God, who gives to all liberally and without reproach; and it will be given to him.”", "Wisdom is available to everyone who asks."],
    ["1 Thessalonians 5:21", "“Test all things, and hold firmly that which is good.”", "Every impression is tested before it is trusted."],
    ["1 Corinthians 14:29", "“Let the prophets speak, two or three, and let the others discern.”", "Weighing what is received is normal and healthy."],
    ["1 Corinthians 14:3", "“But he who prophesies speaks to men for their edification, exhortation, and consolation.”", "Prophetic insight should build up, encourage, and comfort."],
    ["Galatians 6:2", "“Bear one another’s burdens, and so fulfill the law of Christ.”", "Discernment moves us toward love and practical care."],
  ] as [string, string, string][],
  notice: "Scripture quotations are from the World English Bible (WEB), public domain.",
};

/** A teaching page: title, kicker, then headed sections of paragraphs, cards, a step list or a callout. */
export type TeachingBlock =
  | { type: "heading"; text: string }
  | { type: "para"; text: string }
  | { type: "cards"; items: { title: string; question: string; text: string }[] }
  | { type: "steps"; items: { title: string; text: string }[] }
  | { type: "callout"; label: string; text: string };

export const TEACHING: { title: string; kicker: string; blocks: TeachingBlock[] }[] = [
  {
    title: "Before You Begin", kicker: "From sensitivity to discernment", blocks: [
      { type: "heading", text: "Spiritual Sensitivity and Spiritual Discernment" },
      { type: "para", text: "Many believers are spiritually sensitive long before they are spiritually discerning. You may sense heaviness in a room, feel a sudden burden to pray, see a quick mental image, or find that a certain person will not leave your mind. Sensitivity is the capacity to notice these things. Discernment is the ability to make a distinction. It recognizes whether what you are sensing is coming from your own soul, from the Holy Spirit, or from the enemy, and it tells one meaning or burden apart from another. Maturity is knowing what to do with what you have discerned." },
      { type: "para", text: "Hebrews 5:14 describes mature believers as those whose senses have been exercised to discern good and evil. Every impression has a source, and there are three to consider: you, God, or the enemy. Some impressions are invitations from the Holy Spirit. Others are your own emotions, memories, or fatigue speaking, and some are the enemy’s attempts to stir fear, accusation, or confusion (2 Corinthians 2:11). This journal gives you a place to slow down, write honestly, and make those distinctions with the Holy Spirit, then grow into maturity as what you have discerned becomes wise and loving action." },
      { type: "heading", text: "How Impressions Come" },
      { type: "para", text: "Impressions come in many forms. Some people sense through a feeling or emotion that rises without explanation. Others receive a picture, a vision, or something that unfolds like a daydream. Some notice a thought that does not seem to be their own, a sudden smell, or words and images they see on or around a person. Others perceive emotions on people, sensing grief, fear, or joy before anything is said." },
      { type: "para", text: "Each of these is a way of perceiving, and no single form is more spiritual than another. God knows how He has wired you to perceive, and the enemy can try to counterfeit any of these ways. Paying attention to how an impression came is part of discernment. Over time, you will notice which ways you sense most often and what tends to come through each one. The Record section gives you a place to note how each experience came so those patterns become clear." },
    ],
  },
  {
    title: "Introductory Teaching", kicker: "Source, Meaning, and Purpose", blocks: [
      { type: "para", text: "Discernment asks three separate questions about every impression. The first is source: where might this impression be coming from? The second is meaning: what am I sensing, and what might it mean? The third is purpose: why might I be receiving this, and how should I respond? Each question needs its own discernment, and an answer to one does not settle the others." },
      { type: "cards", items: [
        { title: "Source", question: "Where might this impression be coming from?", text: "From my own soul, from the Holy Spirit, or from the enemy. Hold conclusions about source with humility." },
        { title: "Meaning", question: "What am I sensing, and what might it mean?", text: "What the impression points to, and who or what it may concern." },
        { title: "Purpose", question: "Why might I be receiving this, and how should I respond?", text: "Intercession, comfort, correction, preparation, waiting, or another response God is inviting." },
      ] },
      { type: "para", text: "A person may recognize clearly what they are sensing without immediately understanding its source, meaning, or purpose. You may know that you feel grief and still not know whose grief it is or why it has come to you. You may sense that the Holy Spirit is highlighting someone and still need time to understand what He is showing you. Clarity in one area is a gift, and it is also an invitation to keep seeking in the others. Like Daniel, we often receive first and then set our hearts to understand (Daniel 8:15; 10:12)." },
      { type: "heading", text: "How the Journal Holds These Questions" },
      { type: "para", text: "Every section of an entry gives these three questions room to unfold over time. You do not need every answer on the first day. The journal is built so you can return as your understanding grows." },
      { type: "steps", items: [
        { title: "Record", text: "Write what you sensed and how it came before deciding where it came from or what it means." },
        { title: "Brainstorm", text: "Explore possible sources and meanings with the Holy Spirit without settling on one too quickly." },
        { title: "Interpretation", text: "Write what you currently believe the impression means, and hold your conclusions about its source loosely." },
        { title: "Application", text: "Consider the purpose and decide how to respond with God’s heart." },
        { title: "Revisit", text: "Record feedback and notice whether it confirms, challenges, or clarifies the source, meaning, or purpose." },
        { title: "Entry Review", text: "Mark where your understanding of all three stands today, knowing it may continue to grow." },
      ] },
    ],
  },
  {
    title: "Introductory Teaching", kicker: "The Gift of Discerning of Spirits", blocks: [
      { type: "para", text: "Every believer is called to grow in discernment through the Word, prayer, and maturity. Scripture also describes a specific gift of the Spirit called the discerning of spirits (1 Corinthians 12:10). People with this gift often perceive the spiritual atmosphere around them with unusual sensitivity. They may sense when God is moving, when the enemy is at work, or when something is coming from a person’s own soul. Some who pick up this journal carry this gift, sometimes without having a name for it." },
      { type: "para", text: "A gift of the Spirit needs to be developed just like any other gift. Paul urged Timothy not to neglect the gift that was in him and to stir it up (1 Timothy 4:14; 2 Timothy 1:6). An undeveloped gift can feel overwhelming, confusing, or even burdensome, especially when you sense things you do not understand. A developed gift becomes a tool of service in the hands of the Holy Spirit. Practice, testing, Scripture, and love are what shape it, and this journal is built to give you that practice." },
      { type: "heading", text: "Discerning with God’s Heart and God’s Word" },
      { type: "para", text: "The Word of God is our measuring line for every impression. Hebrews 4:12 says the Word is sharper than any two-edged sword, piercing even to the dividing of soul and spirit. That is the very distinction discernment is after. When you are unsure whether something is from you, from God, or from the enemy, bring it to the Scriptures and let the Word divide it. God will never lead you in a direction that contradicts what He has already spoken." },
      { type: "para", text: "Keep the heart of God in view as well. We are His servants, called to serve Him and to serve His people, so what we sense is rarely about us alone. At the same time, God is always working on us, and an impression may be about our own hearts. Discernment is needed even in that question. Ask, “What is God showing me, and what does His heart look like here?” That one question keeps you anchored in love, humility, and service." },
    ],
  },
  {
    title: "Introductory Teaching", kicker: "Receiving and Understanding", blocks: [
      { type: "para", text: "Daniel is one of Scripture’s clearest examples of a person who received revelation and then pursued its meaning. After seeing a vision, he writes, “I sought to understand it” (Daniel 8:15). Later, the messenger sent to him explains that Daniel’s words were heard from the first day he set his heart to understand and humbled himself before God (Daniel 10:12). Daniel did not treat the experience as finished the moment it happened. He treated it as the beginning of a conversation with God." },
      { type: "para", text: "Understanding often unfolds over time. It may come through prayer, through writing, or through a conversation with someone you trust. It may come as Scripture is opened, as wise counsel is sought, or as later events shed light on what you first sensed. Jesus promised that the Holy Spirit would teach us and bring things to remembrance (John 14:26), and that the Spirit of truth would guide us into all truth (John 16:13). Guidance is a journey, which is why this journal invites you to return to an entry as often as you need." },
      { type: "heading", text: "Interpretation and Application" },
      { type: "para", text: "Understanding what an impression might mean is one task. Understanding why you received it and what you should do with it is another. A person can correctly sense that a friend is grieving and still respond poorly by announcing it, analyzing it, or ignoring it. Interpretation asks, “What might God be showing me?” Application asks, “Why might He be showing me this, and how should I respond?” Both questions matter, so this journal gives each one its own space." },
      { type: "para", text: "Application is where discernment grows into maturity, and Scripture gives us helpful guardrails for that response. Prophetic expression is meant to build up, encourage, and comfort (1 Corinthians 14:3). Some impressions call us to intercession, some to practical help, and some simply to wait. Galatians 6:2 reminds us to bear one another’s burdens, which means discernment should always move us toward love. When you are unsure what to do, James 1:5 invites you to ask God for wisdom, and He gives it generously." },
    ],
  },
  {
    title: "Introductory Teaching", kicker: "Discernment and Personal Transformation", blocks: [
      { type: "para", text: "Sometimes an impression that seems to concern another person becomes an invitation for your own growth. You may notice a pattern in someone else and later discover the same pattern within yourself. You may find that the counsel you were ready to give someone else is counsel the Holy Spirit is offering to you. These moments can be humbling, and they are also deeply kind. God often uses what we notice in others to show us what He wants to heal, correct, or develop in us." },
      { type: "para", text: "Discernment was never meant to be a way of gathering information about people. Mature discernment bears fruit in wisdom, love, and appropriate action. If an impression leaves you proud, suspicious, or eager to expose someone, pause and bring it back to the Lord. If it moves you toward prayer, compassion, humility, and obedience, you are moving in the right direction. Keep the question of your own heart open every time you write." },
      { type: "heading", text: "Developing Discernment Through Practice" },
      { type: "para", text: "Discernment grows the way any skill grows: through consistent, honest practice. Documenting your experiences gives you a record you can return to and learn from. Testing your interpretations keeps you humble and anchored in Scripture, just as Paul instructs believers to test all things and hold firmly to what is good (1 Thessalonians 5:21). Revisiting earlier entries helps you notice what you understood well, what you misread, and what you are still waiting to understand. Over time, patterns emerge that teach you how the Holy Spirit tends to get your attention." },
      { type: "para", text: "Approach this process with humility, faith, and patience. Discernment is different from skepticism. We test what we sense because we trust God and want to honor what He is saying. Not every impression will be understood right away, and some entries will remain open for weeks or longer. The church in Corinth was told to let others weigh what was spoken (1 Corinthians 14:29), which shows that testing is a normal part of mature prophetic life. Over time, sensitivity will develop into discernment, and discernment into maturity." },
      { type: "callout", label: "A word before you write", text: "Sensitivity notices. Discernment distinguishes. Maturity knows what to do with it. Every entry in this journal moves through the same rhythm: experience, exploration, understanding, application, and growth. You will hear, record, interpret, respond, and build. The goal is more than knowing what you felt. The goal is obedience to what God is saying." },
    ],
  },
];

export const HOW_TO_USE = {
  title: "How to Use This Journal",
  kicker: "Structure without restriction",
  intro: "Each entry moves through four primary sections, supported by two companion sections.",
  steps: [
    ["Record", "What did I experience?", "Write the whole story first. Record what happened, what you sensed, and how it unfolded, without stopping to explain it."],
    ["Brainstorm", "What connections am I making?", "Think and pray on paper. Explore questions, Scriptures, patterns, and more than one possible explanation."],
    ["Interpretation", "What might God be showing me?", "Write what you currently believe the Holy Spirit may be communicating. This section may stay open until you understand more."],
    ["Application", "Why might God be showing me this, and what should I do with it?", "Consider the purpose of the experience and record both your intended response and the actions you have taken."],
    ["Revisit", "What do I understand now?", "Return here at any stage, as often as you need. Record the feedback you receive and date each new reflection so you can see how your understanding developed."],
    ["Entry Review", "What am I learning?", "Close the entry by checking your process, naming your key takeaway, and marking where you are now with the source, meaning, and purpose."],
  ] as [string, string, string][],
  flowLabel: "The flow",
  flow: "Experience → Exploration → Understanding → Application → Reflection and Growth",
};

export const CORROBORATION = "Corroboration means later information or events lined up with what you sensed. It does not prove where an impression came from, so hold conclusions about its source with humility.";

export const GUIDELINES = {
  title: "A Few Guidelines",
  kicker: "For every entry",
  items: [
    ["Prompts are optional.", "The small questions on each page are there for the moments you feel stuck. If you are writing freely, ignore them and keep going."],
    ["Take your time.", "You never need to finish an entry in one sitting. Leave sections open and come back over days, weeks, or longer."],
    ["Keep your first interpretation.", "Never erase what you first believed. Write updates in the Revisit section so the growth of your understanding stays visible."],
    ["Keep God’s heart and Word in view.", "Ask what God is showing you and weigh every impression against Scripture. We serve Him and His people, and He is also working on us."],
    ["Date everything.", "The date of the experience and the date you recorded it may differ. Both are worth noting."],
    ["Number and log each entry.", "Give every entry a number and add it to the Discernment Tracker and Pattern Tracker so you can find it again and see your patterns."],
    ["Use continuation pages.", "When a section needs more room, use a continuation page and write the entry number and date at the top."],
    ["Pause to notice patterns.", "Every few months, complete a Recognizing My Patterns page and a Season Summary."],
  ] as [string, string][],
  calloutLabel: "Corroboration and certainty",
  firstHeading: "Writing your first entry",
  first: "Choose a quiet moment soon after the experience. Pray a simple prayer such as, “Holy Spirit, help me see this clearly.” Write your Record without editing yourself. Move to the Brainstorm only when the story is on the page. If you get stuck, glance at the prompts in the left margin, then return to writing.",
};

export const DIVIDERS = {
  samples: {
    kicker: "Completed Examples", title: "Sample Entries", subtitle: "Two discernment journeys",
    paras: [
      "These two entries show what a completed process can look like. Each one keeps the experience, the interpretation, later information, and the response clearly separated.",
      "Sections are shown condensed so each story can be read in a few pages. In the journal, every section has its full writing space. Neither example claims certainty about the source of the experience.",
    ],
    specs: [] as [string, string][],
  },
  guided: {
    kicker: "The Guided Entry", title: "Margin Guidance", subtitle: "One complete entry",
    paras: [
      "Every entry uses the same layout. Section labels and optional guiding questions sit in the left margin, and the writing area stays open from top to bottom. No prompt ever sits above or between your writing lines.",
      "Experienced journalers can ignore the margin entirely. On continuation pages the margin becomes space for your own notes and Scripture references.",
    ],
    /** {lines} is filled in from the interior size. */
    specs: [["Margin", "0.98 in on the left of every page"], ["Writing area", "About 83% of the text block"], ["Lines", "College rule, {lines} per full page"]] as [string, string][],
  },
  templates: {
    kicker: "Reusable Pages", title: "Continuation Templates", subtitle: "Eight pages to extend any entry",
    paras: ["Use these pages whenever a section needs more room. Write the entry number and date at the top so each page connects back to its original experience."],
    specs: [] as [string, string][],
  },
};

/** The margin column of each guided section. */
export const SECTIONS: Record<FeelerSection, { title: string; question: string; intro: string; prompts: string[]; next?: { label: string; text: string } }> = {
  record: {
    title: "Record", question: "What did I experience?",
    intro: "Describe your experience in its entirety. Record what happened, what you sensed, what you were thinking or feeling, and how the experience unfolded.",
    prompts: ["What was happening around me?", "What was happening within me?", "What did I sense, and how did it come?", "What stood out?", "When did it begin?", "Did anything change?"],
    next: { label: "Brainstorm", text: "Now that you have documented your experience, take some time with the Holy Spirit to explore what stood out to you and why." },
  },
  brainstorm: {
    title: "Brainstorm", question: "What connections am I making?",
    intro: "As you reflect on your experience with the Holy Spirit, explore the connections, thoughts, questions, patterns, and possibilities that come to mind.",
    prompts: ["What am I connecting this to?", "Why might this have stood out?", "Could this be coming from me, from God, or from the enemy?", "Does this remind me of something?", "What patterns am I noticing?", "What Scriptures come to mind?", "What happened when I prayed?", "What other explanations are possible?", "What am I still seeking to understand?"],
    next: { label: "Interpretation", text: "Looking at the connections you have made, what are you beginning to understand? Continue seeking the Holy Spirit for clarity." },
  },
  interpretation: {
    title: "Interpretation", question: "What might God be showing me?",
    intro: "Based on your experience, reflections, prayer, and the connections you have made, what do you currently believe the Holy Spirit may be communicating?",
    prompts: ["What is the central message?", "What am I beginning to understand?", "Who or what might this concern?", "Could this be addressing something within me?", "How does this align with Scripture?", "Does this reflect the heart of God?", "What remains unclear?"],
    next: { label: "Application", text: "As you gain understanding, consider the purpose of what you have received. How might the Holy Spirit be leading you to respond?" },
  },
  application: {
    title: "Application", question: "Why might God be showing me this, and what should I do with it?",
    intro: "What might be the purpose of this experience? How might the Holy Spirit be leading you to respond?",
    prompts: ["Why might I be receiving this?", "Is there something I need to pray about?", "Is there someone I can encourage or comfort?", "Is there something God may be developing within me?", "Is there a change I need to make?", "Should I take action or wait for further understanding?"],
  },
  revisit: {
    title: "Revisit", question: "What do I understand now?",
    intro: "Return here at any stage. Record the feedback you receive, date each new reflection, and keep your original interpretation intact.",
    prompts: ["What has happened since my initial entry?", "What feedback have I received?", "Did someone independently share information that relates to what I sensed?", "What has been confirmed, challenged, or clarified?", "Does this feedback change my understanding of the source, meaning, or purpose?", "What connections am I making now?", "What am I still seeking the Lord about?", "What do I understand now that I did not understand before?"],
    next: { label: "Entry Review", text: "When you are ready to pause, complete the Entry Review on the next two pages." },
  },
};

export const HOW_IT_CAME = ["Feeling", "Picture or vision", "Thought", "Daydream", "Smell", "Words", "Emotions on people", "Other"];
export const PURPOSES = ["Intercession", "Comfort", "Encouragement", "Personal transformation", "Correction", "Preparation", "Wisdom", "Practical action", "Waiting on God"];

export const REVIEW = {
  title: "Entry Review", kicker: "Reflect · Review · Grow",
  processHeading: "My Discernment Process",
  process: ["I documented my experience.", "I explored connections through brainstorming.", "I sought the Holy Spirit for understanding.", "I explored and tested my interpretation.", "I considered the purpose of the impression.", "I identified an appropriate response or next step.", "I recorded additional information or corroboration, where available."],
  processNote: "Unchecked items are an invitation to return later. Leave them open and come back when you are ready.",
  takeaway: ["My Key Takeaway", "What is the main understanding or insight I gained from this experience?"],
  learned: ["What I Learned About Discernment", "What has this experience taught me about recognizing impressions, seeking understanding, or responding to the Holy Spirit?"],
};

export const WHERE = {
  title: "Entry Review · Continued", heading: "Where I Am Now", kicker: "My current understanding",
  intro: "Mark what is true for you today. These choices reflect your current understanding, and they may change as you keep processing, receive feedback, and revisit this entry.",
  updated: "Last updated",
  groups: [
    { title: "Current Entry Status", hint: "Choose one", multi: false, options: ["Still processing", "Seeking interpretation", "Seeking application", "Awaiting further confirmation", "Ready to respond", "Completed for now"] },
    { title: "Perceived Source", hint: "Mark all that apply", multi: true, options: ["Holy Spirit", "Self", "Enemy", "Uncertain"] },
    { title: "Current Understanding", hint: "Choose one", multi: false, options: ["Clear", "Developing", "Uncertain"] },
    { title: "Interpretation Outcome", hint: "Choose one", multi: false, options: ["Awaiting additional information", "Partially corroborated", "Corroborated by subsequent information or events", "Original interpretation revised", "Original interpretation not supported", "Unresolved"] },
    { title: "Perceived Purpose", hint: "Mark all that apply", multi: true, options: [...PURPOSES, "Other", "Still seeking understanding"] },
  ],
  feedback: ["Feedback That Shaped My Understanding", "What did I hear, see, or learn later that confirmed, challenged, or clarified what I sensed?"],
};

/** The two completed sample entries (handwriting in Caveat on the lines). */
export const SAMPLES: Record<1 | 2, {
  title: string; kicker: string; entryTitle: string; howItCame: string;
  record: string[]; brainstorm: string[]; interpretation: string;
  application: { purposes: string; intended: string; done: string };
  revisit: { label: string; text: string }[];
  takeaway: string; learned: string; feedback: string;
  marks: Record<string, string[]>;
}> = {
  1: {
    title: "Sample Entry One", kicker: "Discernment leading to intercession and comfort",
    entryTitle: "Anxiety and sadness at the movie", howItCame: "Feeling · Emotions",
    record: ["After my birthday dinner, I went to see a movie with two close friends. As we watched, the movie brought out feelings of anxiety and sadness in me.", "Both feelings stayed with me through the rest of the movie."],
    brainstorm: ["As I sat with the anxiety, I began connecting it to people in my life. A family member came to mind, and I wondered if it was connected to him. I told my friends and the three of us prayed for him together. Afterward the anxiety lifted.", "The sadness did not lift. I wondered if it was about another family member, so I prayed about that too, but it stayed. Still asking: was this only the movie, or is the sadness about someone near me?"],
    interpretation: "The Holy Spirit may have used what the movie stirred in me to draw my attention to people who needed prayer tonight. The anxiety may be connected to my family member. I hold that loosely, since feeling relief after prayer does not prove where a feeling came from. The sadness is still unclear, and I do not want to force an answer.",
    application: { purposes: "Possible purposes: intercession, comfort, waiting on God.", intended: "Intended response: keep praying for him this week and check on him without announcing what I sensed. Keep the sadness before the Lord and stay alert to anyone around me who may need comfort.", done: "Done: prayed for him with my friends that night." },
    revisit: [
      { label: "Later that night", text: "As we were leaving, one of my friends shared that she was sad because today would have been her mother’s birthday. We stopped, held her, and prayed with her. I am grateful I stayed open instead of deciding the sadness had to be about my family." },
      { label: "Date ____", text: "Another family member told me that the person we prayed for does struggle with fear. That lines up with the anxiety I sensed, so I am marking it partially corroborated. My first interpretation of the sadness was incomplete. I am leaving it on the page so I can remember how my understanding grew." },
    ],
    takeaway: "What I sensed became an opportunity to love well. Prayer was the right first response, and comfort was the right second one.",
    learned: "My first guess about who an impression concerns can be wrong even when the impression itself is meaningful. Staying open kept me from placing the sadness on the wrong person.",
    feedback: "A friend shared that she was sad because it would have been her mother’s birthday. Later, a family member shared that the person we prayed for struggles with fear.",
    marks: { "Current Entry Status": ["Completed for now"], "Interpretation Outcome": ["Partially corroborated"], "Perceived Purpose": ["Intercession", "Comfort", "Waiting on God"] },
  },
  2: {
    title: "Sample Entry Two", kicker: "Discernment leading to personal transformation",
    entryTitle: "Realistic goals", howItCame: "Thought · Picture",
    record: ["During my quiet time, a sequence of thoughts and mental pictures came to me about someone I know and her struggle to set realistic goals. I saw her starting projects with excitement and then becoming overwhelmed.", "I started working out solutions for her: smaller steps, clearer timelines, fewer commitments at once. The longer I thought about it, the more frustrated I became with the whole situation."],
    brainstorm: ["Why did she come to mind so strongly? I have noticed this pattern in her before, so part of this may simply be my own observation. My frustration stood out because it felt bigger than the situation called for.", "Was I meant to pray for her, encourage her, or offer help if she asks? Scriptures that came to mind: Proverbs 16:3 and Luke 14:28 about counting the cost before building. Question I almost skipped: could this be about me?"],
    interpretation: "At first I believed the Holy Spirit might be highlighting her need for wisdom in planning so that I could pray for her. I am not certain. My frustration makes me want to look at my own heart before I say anything to anyone.",
    application: { purposes: "Possible purposes: intercession, wisdom, personal transformation.", intended: "Intended response: pray for her this week and wait before offering any advice.", done: "Done: prayed for her during quiet time." },
    revisit: [
      { label: "Date ____", text: "Today someone pointed out that I have been setting unrealistic goals in my own life. It stung, and it also felt familiar. I went back to the solutions I wrote for her, and they apply to me: smaller steps, clearer timelines, fewer commitments." },
      { label: "Continued", text: "I am keeping my first interpretation as written and adding this: the experience may have been at least as much about me as about her. Revised response: apply these principles to my own plans this month and ask a trusted friend to hold me accountable. Keep praying for her with compassion instead of frustration." },
    ],
    takeaway: "Something I noticed in someone else became an invitation to examine and adjust my own life.",
    learned: "When an impression comes with strong frustration or judgment, I should first ask whether the Holy Spirit is pointing at my own heart.",
    feedback: "Someone pointed out that I have been setting unrealistic goals in my own life.",
    marks: { "Current Entry Status": ["Ready to respond"], "Interpretation Outcome": ["Original interpretation revised"], "Perceived Purpose": ["Intercession", "Personal transformation", "Wisdom"] },
  },
};

export const TRACKERS = {
  discernment: {
    title: "Discernment Tracker", kicker: "Every experience, in one place",
    columns: [["No.", 0.45], ["Date", 0.75], ["Experience Title", 2.6], ["Page", 0.45], ["Status", 0.9], ["Outcome", 0.9]] as [string, number][],
    legend: [["Status", "Processing · Interpreting · Applying · Confirming · Ready · Complete"], ["Outcome", "Waiting · Partial · Corroborated · Revised · Not supported · Unresolved"]] as [string, string][],
    note: "Write the word that matches what you marked on the Entry Review.",
  },
  pattern: {
    title: "Pattern Tracker", kicker: "How I perceive, discern, and respond",
    columns: [["No.", 0.4], ["How It Came", 0.95], ["What I Sensed", 1.25], ["Source", 0.7], ["Feedback Received", 1.25], ["Purpose", 0.85], ["Response", 1.05]] as [string, number][],
    legend: [["How it came", "Feeling  ·  Picture or vision  ·  Thought  ·  Daydream  ·  Smell  ·  Words  ·  Emotions on people  ·  Other"], ["Source", "Holy Spirit  ·  Self  ·  Enemy  ·  Uncertain"], ["Purpose", "Intercession  ·  Comfort  ·  Encouragement  ·  Transformation  ·  Correction  ·  Preparation  ·  Wisdom  ·  Action  ·  Waiting  ·  Seeking"]] as [string, string][],
    note: "Use the same row as the Discernment Tracker on the facing page. A few words are enough for each column.",
  },
};

export const SEASON = {
  title: "Season Summary", kicker: "Discernment Tracker",
  top: [["Season", "From", "To"], ["Entries numbered", "Through"]],
  counts: ["Total experiences documented", "Experiences still being processed", "Impressions subsequently corroborated", "Impressions partially corroborated", "Interpretations revised", "Interpretations not supported", "Experiences remaining unresolved"],
  patternsHeading: "Patterns This Season",
  patterns: ["How impressions most often came", "Sources I most often discerned", "Feedback that shaped my understanding", "Purposes that emerged most often"],
  noticing: ["What I Am Noticing", "What do these numbers show me about my growth, my patterns, and my relationship with the Holy Spirit?"],
  note: "These counts help you observe your development and notice patterns. They are never a spiritual accuracy score. " + CORROBORATION,
};

export const PATTERNS = [
  { title: "Recognizing My Patterns", kicker: "Periodic reflection", fields: ["Season", "Entries reviewed"], consider: ["What types of impressions do I frequently experience?", "How do I typically recognize them?", "What helps me gain understanding?", "What assumptions have I noticed?"] },
  { title: "Periodic Reflection · Continued", kicker: "", fields: [] as string[], consider: ["What have I learned about distinguishing my emotions from possible spiritual impressions?", "How has my relationship with the Holy Spirit developed?", "How am I growing in discernment, wisdom, love, and obedience?"] },
];

export const TEMPLATES: Record<"record" | "brainstorm" | "interpretation" | "application" | "revisit" | "prayer" | "free" | "map", { title: string; kicker: string; extra?: string; grid?: "lines" | "dots" }> = {
  record: { title: "Record", kicker: "Continued" },
  brainstorm: { title: "Brainstorm", kicker: "Continued" },
  interpretation: { title: "Interpretation", kicker: "Continued" },
  application: { title: "Application", kicker: "Continued" },
  revisit: { title: "Revisit", kicker: "Continued" },
  prayer: { title: "Prayer & Reflection", kicker: "Pray · Listen · Respond", extra: "Scripture I am holding" },
  free: { title: "Free Writing", kicker: "Lined page" },
  map: { title: "Brainstorm Map", kicker: "Dot grid for mind mapping", grid: "dots" },
};
