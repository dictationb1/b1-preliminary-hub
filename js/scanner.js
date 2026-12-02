/* E1–E6 error scanner — detects the six Sinhala-L1 watch-list patterns in free text.
   Every pattern mirrors the personalised error-correction matrix (see data/exam_data.json
   and AI_AGENT_MASTER_BRAIN.md). Detect-only: never rewrites the learner's text. */
(function () {
  "use strict";

  var RULES = [
    {
      code: "E1", label: "there is / there are",
      test: function (t, m) {
        var hits = [];
        var re = /\bthere\s+(has|have|had)\b(?!\s+been\b)/gi, x;
        while ((x = re.exec(t))) hits.push({ text: x[0], why: "Existence uses BE: there is / are / was / were / will be. (There HAS BEEN + participle is correct — this was not that.)" });
        re = /\bin\s+(my|our|the)\s+(town|village|country|city|area|street)\b[^.!?]{0,40}\bit\s+has\b/gi;
        while ((x = re.exec(t))) hits.push({ text: x[0], why: "Use 'there is/are…' for existence, not 'it has…'." });
        return hits;
      }
    },
    {
      code: "E2", label: "missing auxiliary be",
      test: function (t) {
        var hits = [], x;
        var re = /\b(i|you|we|they|he|she|it)\s+((?!am\b|is\b|are\b|was\b|were\b|be\b|been\b|being\b|have\b|has\b|had\b|do\b|does\b|did\b|will\b|would\b|can\b|could\b|may\b|might\b|must\b|should\b|going\b)[a-z']{2,}ing)\b/gi;
        while ((x = re.exec(t))) hits.push({ text: x[0], why: "An -ing verb is never complete — add its helper: " + cap(x[1]) + " IS/AM/ARE/WAS/WERE " + x[2].toLowerCase() + "." });
        re = /\b(what|where|why|how)\s+(you|he|she|they|i|we)\s+[a-z']{2,}ing\b/gi;
        while ((x = re.exec(t))) hits.push({ text: x[0], why: "Question order needs the auxiliary: 'What ARE you doing?'" });
        re = /\b(road|window|car|house|home|phone|book|shop|room|bridge|school|temple)\s+(repaired|built|stolen|broken|sold|opened|closed|cleaned|painted)\b(?!\s+(by|last|yesterday|now)\b)/gi;
        while ((x = re.exec(t))) hits.push({ text: x[0], why: "Passive needs BE + participle: 'The road WAS repaired…'." });
        return hits;
      }
    },
    {
      code: "E3", label: "get / got / take misuse",
      test: function (t) {
        var hits = [], x;
        var patterns = [
          [/\bi'?\s*m\s+got\b/gi, "'I'm got' mixes BE and GET — say 'I'm tired' or 'I got tired'."],
          [/\b(got|getting|gets)\s+(a\s+|an\s+|some\s+|many\s+|so many\s+)?(mistakes?|errors?)\b/gi, "You MAKE mistakes — the noun chooses the verb."],
          [/\b(got|getting)\s+(a\s+)?(shower|bath|breakfast|lunch|dinner|party)\b/gi, "Use HAVE/TAKE: have a shower, have lunch, have a party."],
          [/\b(got|getting)\s+(a\s+)?(photo|photos|picture|pictures)\b/gi, "You TAKE photos."],
          [/\b(take|taking|took)\s+(a\s+)?(mistake|mistakes)\b/gi, "You MAKE a mistake — never take one."]
        ];
        patterns.forEach(function (p) {
          while ((x = p[0].exec(t))) hits.push({ text: x[0], why: p[1] });
        });
        var gt = (t.match(/\b(get|gets|got|getting|take|takes|took|taking)\b/gi) || []).length;
        if (!hits.length && gt >= 4) hits.push({ text: gt + " uses of get/got/take", why: "Heavy get/take usage: check the collocation — make a decision, do homework, have a rest, take a photo/bus." });
        return hits;
      }
    },
    {
      code: "E4", label: "preposition stacking / wrong preposition",
      test: function (t) {
        var hits = [], x;
        var patterns = [
          [/\bask(ed|s|ing)?\s+(about\s+)?from\s+(me|him|her|us|them|you)\b/gi, "ASK goes straight to the person: 'asked ME for…' — no 'about…from' sandwich."],
          [/\bspea(k|ks|king|ked)\s+with\s+(english|sinhala|tamil|french|spanish|german|japanese|chinese|arabic|hindi)\b/gi, "A language = 'speak ENGLISH'; using it = 'speak IN English'."],
          [/\bmarried\s+with\b/gi, "married TO someone — fixed chunk."],
          [/\bgood\s+in\s+(english|maths|math|music|sport|science|history)\b/gi, "good AT a subject or skill."],
          [/\bdiscuss(ed|es|ing)?\s+about\b/gi, "DISCUSS takes no preposition: 'discussed the plan'."],
          [/\banswer(ed|s)?\s+to\s+(the|this|that|my|your|his|her|our|their)\s+question\b/gi, "ANSWER the question — no 'to' (but 'reply to' is correct)."],
          [/\bexplain(ed|s)?\s+(me|him|her|us|them|you)\b/gi, "EXPLAIN something TO someone: 'explain the rules to me'."],
          [/\bgo(ing)?\s+to\s+home\b/gi, "HOME takes no 'to': 'go home'."],
          [/\barrive(d|s|ing)?\s+to\b/gi, "ARRIVE IN a city / ARRIVE AT a place — never 'arrive to'."],
          [/\bdepend(s|ed|ing)?\s+(of|on\s+of)\b/gi, "DEPEND ON — one preposition."],
          [/\blisten(ed|s|ing)?\s+(the|a|an|my|our|their|him|her|them|teacher|music|radio)\b/gi, "LISTEN TO something/someone."],
          [/\blook(ing)?\s+after\s+for\b/gi, "One meaning, one particle — never stack two."]
        ];
        patterns.forEach(function (p) {
          while ((x = p[0].exec(t))) hits.push({ text: x[0], why: p[1] });
        });
        return hits;
      }
    },
    {
      code: "E5", label: "indirect question word order",
      test: function (t) {
        var hits = [], x;
        var patterns = [
          [/\b(i\s+don'?t\s+know|she\s+doesn'?t\s+know|he\s+doesn'?t\s+know|we\s+don'?t\s+know|they\s+don'?t\s+know|i\s+wonder|she\s+wonders?|he\s+wonders?|do you know|could you tell me|can you tell me|tell me)\b[^.!?]{0,40}\b(how|what|when|where|why|which|who)\s+(can|could|do|does|did|will|would|should|am|is|are|was|were)\s+(i|you|we|they|he|she|it)\b/gi, "After know/wonder/tell me, use STATEMENT order: 'how I can…' — or the shorter 'how to…'."],
          [/\bwhat\s+means\b/gi, "'What DOES this word mean?' — direct questions need do/does."],
          [/\bwhere\s+you\s+are\s+going\s*\?/gi, "'Where ARE you going?' — swap the auxiliary and subject."],
          [/\b(i|we|they|you)\s+don'?t\s+know\s+(what|how|where|when)\s+(i|we|they|you|he|she)\s+(can|could|will|would|should)\b/gi, "Statement order after 'don't know': 'what I can do' or 'what to do'."]
        ];
        patterns.forEach(function (p) {
          while ((x = p[0].exec(t))) hits.push({ text: x[0], why: p[1] });
        });
        return hits;
      }
    },
    {
      code: "E6", label: "adjective vs noun / -ed vs -ing",
      test: function (t) {
        var hits = [], x;
        var patterns = [
          [/\b(a|an|the|this|that)?\s?(confidence|importance|success|danger|health|beauty|freedom|difference)\s+(person|people|man|woman|boy|girl|student|place|road|job|food|culture|country|decision|business|thing|trip|game|city|choice)\b/gi, "Before a noun use the ADJECTIVE: confident, important, successful, dangerous, healthy, beautiful, free, different."],
          [/\b(i|we|you|they|he|she|people|students|everyone|nobody)\s+(am|is|are|was|were|be|feel|feels|felt)\s+(boring|confusing|exciting|interesting|tiring|surprising)\b/gi, "-ED = how you feel: I am bored / confused / interested. The -ing form describes what CAUSES the feeling."],
          [/\b(it|the|this|that|lesson|exam|trip|film|movie|book|class|job|game|story|journey|match)\s+(is|was|seems?|sounds?)\s+(bored|confused|excited|interested|tired|surprised)\b/gi, "Things CAUSE the feeling → -ing form: 'the lesson was confusing'."],
          [/\binterested\s+on\b/gi, "interested IN something."]
        ];
        patterns.forEach(function (p) {
          while ((x = p[0].exec(t))) hits.push({ text: x[0], why: p[1] });
        });
        return hits;
      }
    }
  ];

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /** Scan text, return { hits: [{code,label,text,why}], counts: {E1:n,...}, total } */
  function scan(text) {
    var t = (text || "") + " ";
    var hits = [], counts = { E1: 0, E2: 0, E3: 0, E4: 0, E5: 0, E6: 0 };
    RULES.forEach(function (r) {
      var found = r.test(t);
      counts[r.code] += found.length;
      found.forEach(function (h) {
        hits.push({ code: r.code, label: r.label, text: h.text, why: h.why });
      });
    });
    return { hits: hits, counts: counts, total: hits.length };
  }

  window.B1 = window.B1 || {};
  window.B1.scan = scan;
})();
