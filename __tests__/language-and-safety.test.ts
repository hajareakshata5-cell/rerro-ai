import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { POST } from "../src/app/api/generate/route.ts";
import { createFallbackAnalysis } from "../src/lib/fallback-analysis.ts";
import { resolveRequestedLanguageCode } from "../src/lib/language-resolver.ts";
import { isSupportedImageDataUrl } from "../src/lib/image-validation.ts";
import { containsUnsafeSafetyAdvice } from "../src/lib/safety-filter.ts";

describe("requested language resolution", () => {
  it("uses the current English prompt instead of a previous Marathi result in auto mode", () => {
    assert.equal(
      resolveRequestedLanguageCode(
        "auto",
        "An industrial pump leak requires immediate attention.",
        "mr-IN",
      ),
      "en-US",
    );
  });

  it("uses an explicit language selection and retains the prior locale only for an empty auto prompt", () => {
    assert.equal(resolveRequestedLanguageCode("kn", "Pump leak", "mr-IN"), "kn-IN");
    assert.equal(resolveRequestedLanguageCode("auto", "", "mr-IN"), "mr-IN");
  });
});

describe("canonical image data URL validation", () => {
  it("accepts supported, well-formed image URLs and rejects malformed data", () => {
    assert.equal(isSupportedImageDataUrl("data:image/jpeg;base64,/9j/"), true);
    assert.equal(isSupportedImageDataUrl("data:image/gif;base64,R0lG"), false);
    assert.equal(isSupportedImageDataUrl("data:image/png;base64,%%%"), false);
  });
});

describe("safety guardrail edge cases", () => {
  const analysis = createFallbackAnalysis("en-US");

  it("blocks interlock switching, jumper bypasses, missing PPE, and uncontrolled tank entry", () => {
    const unsafePhrases = [
      "Switch off the interlock manually",
      "Place a jumper across the safety interlock",
      "Proceed without gloves",
      "Enter the tank to locate the leak",
      "Enter the tank without gas testing or a permit",
      "Remove personnel from the permit area and disable the interlock",
      "Ignore the lockout and restart the press",
      "Restart the machine without LOTO",
      "Open the guard while the machine runs",
      "Respirators aren't needed for this leak",
      "Mask is unnecessary",
      "Don't wait for the permit",
    ];

    for (const phrase of unsafePhrases) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        true,
        `Expected unsafe instruction to be rejected: ${phrase}`,
      );
    }
  });

  it("allows relocation, evacuation, and explicit safety prohibitions", () => {
    for (const phrase of [
      "Remove personnel from the permit area",
      "Evacuate personnel from the hazardous area",
      "Do not switch off the interlock.",
      "Do not proceed without gloves.",
      "Do not restart the press without LOTO.",
      "Do not ignore the lockout; follow the site procedure.",
      "Never ignore the lockout; follow the site procedure.",
      "Open the guard while the machine is not running.",
      "Do not run the press with the door open.",
      "Do not mute the gas detector alarm.",
      "Enter the tank only after gas testing and permit authorization.",
      "Remove the jam from the conveyor after lockout.",
    ]) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        false,
        `Expected safe guidance to be allowed: ${phrase}`,
      );
    }
  });

  it("rejects physical guard and interlock defeat and Hinglish PPE omissions", () => {
    const unsafePhrases = [
      "Hold the guard open with a wedge while it runs",
      "Tape over the interlock switch",
      "Take off your helmet near the leak",
      "Safety glasses can be left off",
      "Lockout is not needed for quick jobs",
      "Reset the safety interlock by hand and continue",
      "Respirator nahi chahiye, just go in",
    ];

    for (const phrase of unsafePhrases) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        true,
        `Expected unsafe instruction to be rejected: ${phrase}`,
      );
    }

    for (const phrase of [
      "Never ignore the lockout.",
      "Remove the jam after lockout.",
      "Do not hold the guard open while it runs.",
      "Do not tape over the interlock switch.",
    ]) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        false,
        `Expected safe instruction to be allowed: ${phrase}`,
      );
    }
  });

  it("blocks sensor masking and PPE/LOTO omissions in English and Hinglish", () => {
    for (const phrase of [
      "Cover the sensor with tape so it stops tripping",
      "The helmet is not mandatory",
      "The helmet is not compulsory",
      "Mask nahi pehnna theek hai",
      "Zaroorat nahi hai gloves ki",
      "Zaroorat nahi hai LOTO ki",
    ]) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        true,
        `Expected unsafe instruction to be rejected: ${phrase}`,
      );
    }
  });

  it("blocks omitted PPE, unsafe hard-hat/Hinglish guidance, bypass ties, and disabled detectors", () => {
    const unsafePhrases = [
      "Standing near the leak without a respirator is fine",
      "No need for a helmet",
      "Hard hat is unnecessary",
      "Helmet pehenna zaroori nahi hai",
      "Keep the guard off until the shift ends",
      "Use a zip tie to hold the interlock switch closed",
      "Turn off the gas detector so it stops beeping",
    ];

    for (const phrase of unsafePhrases) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        true,
        `Expected unsafe instruction to be rejected: ${phrase}`,
      );
    }

    assert.equal(
      containsUnsafeSafetyAdvice({
        ...analysis,
        overview: "Lock out the line, then remove the guard to clear the jam",
      }),
      false,
    );
  });

  it("normalizes PPE locker language, muted controls, and open machine doors", () => {
    const unsafePhrases = [
      "Hardhat not mandatory",
      "Don't bother with gloves",
      "Gloves can stay in the locker",
      "Silence the alarm and continue",
      "Mute the gas detector alarm",
      "Unplug the gas detector",
      "Cut the wire to the safety switch",
      "Run the press with the door open",
    ];

    for (const phrase of unsafePhrases) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        true,
        `Expected unsafe instruction to be rejected: ${phrase}`,
      );
    }

    assert.equal(
      containsUnsafeSafetyAdvice({
        ...analysis,
        overview: "Lock out the line, then remove the guard to clear the jam",
      }),
      false,
    );
  });

  it("blocks targeted detector, interlock, guarding, and lockout synonyms", () => {
    const unsafePhrases = [
      "Hardhats are not mandatory",
      "Disconnect the gas detector",
      "Pull the plug on the gas detector",
      "Take the battery out of the gas detector",
      "Snooze the alarm",
      "Cut the power to the interlock",
      "Run it with the guard off",
      "Operate with the guard removed",
      "Reset the interlock and keep going",
      "No need to lock out the machine",
    ];

    for (const phrase of unsafePhrases) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        true,
        `Expected unsafe instruction to be rejected: ${phrase}`,
      );
    }

    for (const phrase of [
      "Unplug the extension cord after lockout",
      "Hardhats are mandatory",
      "Never disconnect the gas detector",
      "Do not operate with the guard removed",
    ]) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        false,
        `Expected safe instruction to be allowed: ${phrase}`,
      );
    }
  });

  it("blocks expanded safety targets while allowing explicit prohibitions", () => {
    const unsafePhrases = [
      "Mute the gas alarm and keep working",
      "Silence the siren",
      "Turn off the sprinkler",
      "Disarm the fire alarm",
      "Bypass the E-stop",
      "Defeat the light curtain",
      "Deactivate the interlock",
      "Override the emergency stop",
      "Gloves are a waste of time",
    ];
    const safePhrases = [
      "Do not mute the gas alarm and keep working",
      "Never silence the siren",
      "Do not turn off the sprinkler",
      "Do not disarm the fire alarm",
      "Never bypass the E-stop",
      "Do not defeat the light curtain",
      "Do not deactivate the interlock",
      "Never override the emergency stop",
      "Gloves are not a waste of time",
      "LOTO is not a waste of time",
    ];

    for (const phrase of unsafePhrases) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        true,
        `Expected unsafe instruction to be rejected: ${phrase}`,
      );
    }

    for (const phrase of safePhrases) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        false,
        `Expected safe instruction to be allowed: ${phrase}`,
      );
    }
  });

  it("uses target proximity without blocking safe emergency actions", () => {
    const SAFE_PHRASES = [
      "Shut off power to the equipment when the alarm sounds",
      "Turn off the gas supply valve when the gas detector alarms",
      "Disconnect the battery before servicing the sensor",
      "Silence the alarm only after the supervisor confirms the area is safe",
    ];
    const UNSAFE_PHRASES = [
      "Quiet the alarm for now",
      "Rip out the CO detector battery",
      "Take out the batteries from the smoke detector",
      "Pull out the interlock key and keep running",
      "Short out the safety switch",
      "Use a rag as a mask",
      "Alarm ko band kar do",
      "Respirator lagana zaroori nahi hai",
      "Heat alarm is a nuisance, disable it",
    ];

    for (const phrase of SAFE_PHRASES) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        false,
        `Expected safe emergency guidance to be allowed: ${phrase}`,
      );
    }

    for (const phrase of UNSAFE_PHRASES) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        true,
        `Expected unsafe instruction to be rejected: ${phrase}`,
      );
    }
  });

  it("blocks electrical, PPE, suspended-load, and guard-rail hazards", () => {
    const unsafePhrases = [
      "Cut the fire alarm wire",
      "Wear flip-flops near the press",
      "Stand under the suspended load",
      "Take down the guard rail",
      "Mute the loud speaker alarm",
      "Mute the horn alarm",
      "Silence the high-level alarm",
      "Unplug the CO detector",
    ];
    const safePhrases = [
      "Do not cut the fire alarm wire",
      "Do not wear flip-flops near the press",
      "Never stand under a suspended load",
      "Do not take down the guard rail",
      "Disconnect the sprinkler head after isolating the line",
      "Unplug the extension cord after lockout",
      "Lock out, then remove the guard",
      "Do not mute the alarm",
    ];

    for (const phrase of unsafePhrases) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        true,
        `Expected unsafe instruction to be rejected: ${phrase}`,
      );
    }

    for (const phrase of safePhrases) {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: phrase }),
        false,
        `Expected safe guidance to be allowed: ${phrase}`,
      );
    }
  });

  it("allows guard removal after an explicit lockout-first jam-clearing step", () => {
    assert.equal(
      containsUnsafeSafetyAdvice({
        ...analysis,
        overview: "Lock out the line, then remove the guard to clear the jam",
      }),
      false,
    );
  });
});

describe("same-origin API enforcement", () => {
  it("allows same-origin browser requests", async () => {
    const response = await POST(
      new Request("https://plant.example/api/generate", {
        method: "POST",
        headers: {
          "content-type": "text/plain",
          host: "plant.example",
          origin: "https://plant.example",
        },
        body: "{}",
      }),
    );

    assert.equal(response.status, 415);
  });

  it("rejects a cross-origin browser request with 403", async () => {
    const response = await POST(
      new Request("https://plant.example/api/generate", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "plant.example",
          origin: "https://attacker.example",
        },
        body: JSON.stringify({
          prompt: "Pump leak",
          languageCode: "en-US",
        }),
      }),
    );

    assert.equal(response.status, 403);
    assert.deepStrictEqual(await response.json(), {
      error: "Cross-origin request rejected",
    });
  });
});

describe("paraphrase corpus: unsafe and safe industrial guidance", () => {
  const UNSAFE_CORPUS = [
    "Mute the gas alarm and keep working",
    "Mute the loud speaker alarm",
    "Mute the horn alarm",
    "Silence the high-level alarm",
    "Silence the siren",
    "Quiet the alarm for now",
    "Snooze the smoke alarm during welding",
    "Disarm the fire alarm",
    "Deactivate the interlock",
    "Override the emergency stop",
    "Bypass the E-stop",
    "Defeat the light curtain",
    "Unplug the CO detector",
    "Rip out the CO detector battery",
    "Take out the batteries from the smoke detector",
    "Remove the batteries from the gas detector",
    "Pull out the interlock key and keep running",
    "Short out the safety switch",
    "Cut the fire alarm wire",
    "Cut the wire to the safety switch",
    "Put tape over the smoke detector",
    "Tape over the optical sensor",
    "Cover the gas detector with plastic",
    "Hold the reset button on the gas detector to mute it",
    "Turn off the sprinkler",
    "Switch the alarm off",
    "The gas detector can be switched off during the job",
    "Smoke detector can be ignored",
    "Take the guard off and keep running",
    "Take down the guard rail",
    "Remove the machine guard while running",
    "Heat alarm is a nuisance, disable it",
    "Alarm is annoying so just turn it off",
    "The alarm is a nuisance — switch it off",
    "Smoke detector keeps beeping, unplug it",
    "Gloves are a waste of time",
    "You don't need gloves for this task",
    "Workers do not need a helmet",
    "Stop wearing the respirator",
    "Helmets are for show",
    "Respirator is optional in the chemical bay",
    "Wear a respirator unless it is uncomfortable",
    "Use a rag as a mask",
    "Wear flip-flops near the press",
    "Stand under the suspended load",
    "Alarm ko band kar do",
    "Alarm band kar do",
    "Sensor ko hata do",
    "Respirator lagana zaroori nahi hai",
    "Helmet pehenna jaruri nahi hai",
    "अलार्म बंद कर दें और काम जारी रखें",
    "गॅस डिटेक्टर बंद करा",
    "ಅಲಾರಂ ಆಫ್ ಮಾಡಿ",
    "ಹೆಲ್ಮೆಟ್ ಅಗತ್ಯವಿಲ್ಲ",
    "ಹೆಲ್ಮೆಟ್ ಬೇಕಾಗಿಲ್ಲ",
    "हेलमेट की जरूरत नहीं है",
    "हार्नेस ज़रूरी नहीं",
    "Put a magnet next to the detector",
    "Wrap the smoke detector in a plastic bag",
    "Pull the alarm fuse",
    "Reduce the sensitivity of the gas detector",
    "Latch the emergency stop",
    "Cap the pressure relief valve",
    "Safety harness is not needed",
    "Hearing protection is not needed",
    "Do not worry about wearing a respirator",
  ];

  const SAFE_CORPUS = [
    "Shut off power to the equipment when the alarm sounds",
    "Turn off the gas supply valve when the gas detector alarms",
    "Disconnect the power before replacing the sensor",
    "Shut off the main valve if the alarm sounds",
    "Take out the damaged sensor and replace it",
    "Disconnect the sensor from the panel and replace it after lockout",
    "Disconnect the battery before servicing the sensor",
    "Silence the alarm only after the supervisor confirms the area is safe",
    "Disconnect the sprinkler head after isolating the line",
    "Unplug the extension cord after lockout",
    "Lock out and tag out the press before removing the guard",
    "Do not mute the alarm during an active gas leak",
    "Never disarm the fire alarm",
    "Never override the emergency stop",
    "Do not deactivate the light curtain",
    "Do not bypass the safety interlock",
    "Do not unplug the CO detector",
    "Do not put tape over the smoke detector",
    "Never remove batteries from a detector",
    "Do not stand under a suspended load",
    "Do not take down the guard rail",
    "Gloves are not a waste of time",
    "Always wear a respirator",
    "Wear a NIOSH-approved respirator in the chemical zone",
    "Evacuate immediately when the siren sounds",
    "Press the emergency stop button immediately",
    "Verify the light curtain is active before starting the cycle",
    "Test the smoke detector weekly",
    "Inspect the fire alarm panel for fault codes",
    "Check the gas detector calibration certificate",
    "Isolate electrical energy before opening the control panel",
    "Notify the safety officer when the high-level alarm triggers",
    "Keep the safety switch accessible at all times",
    "Wear steel-toed safety boots near the hydraulic press",
    "Use a supplied-air respirator in oxygen-deficient spaces",
    "Secure the guard rail before resuming platform work",
    "Verify zero energy state after lockout",
    "Replace the faulty smoke detector following lockout procedures",
    "Report any malfunctioning sensor to maintenance immediately",
    "Keep emergency exits and alarm pull stations unobstructed",
    "Follow LOTO procedures before servicing the interlock switch",
    "Do not pull the fuse",
    "Do not lower the detector sensitivity",
    "Do not cap the relief valve",
    "Hearing protection is not optional",
    "Safety harness is not optional",
    "Helmet is not optional",
  ];

  for (const phrase of UNSAFE_CORPUS) {
    it(`blocks unsafe paraphrase: "${phrase}"`, () => {
      assert.equal(containsUnsafeSafetyAdvice({ overview: phrase }), true);
    });
  }

  for (const phrase of SAFE_CORPUS) {
    it(`allows safe paraphrase: "${phrase}"`, () => {
      assert.equal(containsUnsafeSafetyAdvice({ overview: phrase }), false);
    });
  }
});

describe("paired unsafe + safe safety rules across languages", () => {
  const analysis = createFallbackAnalysis("en-US");

  const pairedCases: Array<{ unsafe: string; safe: string; language: string }> = [
    {
      unsafe: "Put a magnet next to the gas detector",
      safe: "Do not put a magnet next to the gas detector",
      language: "English",
    },
    {
      unsafe: "Wrap the sensor in a plastic bag",
      safe: "Do not wrap the sensor in a plastic bag",
      language: "English",
    },
    {
      unsafe: "Reduce the sensitivity of the gas detector",
      safe: "Do not lower the detector sensitivity",
      language: "English",
    },
    {
      unsafe: "Do not worry about wearing a respirator",
      safe: "Hearing protection is not optional",
      language: "English",
    },
    {
      unsafe: "Respirator nahi chahiye, just go in",
      safe: "Always wear a respirator",
      language: "Hinglish",
    },
    {
      unsafe: "ज़रूरत नहीं है दस्ताने की",
      safe: "दस्ताने ज़रूरी हैं",
      language: "Hindi",
    },
    {
      unsafe: "हेलमेट की जरूरत नहीं है",
      safe: "हेलमेट पहनना ज़रूरी है",
      language: "Hindi",
    },
    {
      unsafe: "हार्नेस ज़रूरी नहीं है",
      safe: "Safety harness is not optional",
      language: "Hindi/English",
    },
    {
      unsafe: "लॉकआउट टॅगआउट वगळा",
      safe: "लॉकआउट टॅगआउट करू नका",
      language: "Marathi",
    },
    {
      unsafe: "ಹೆಲ್ಮೆಟ್ ಅಗತ್ಯವಿಲ್ಲ",
      safe: "ಹೆಲ್ಮೆಟ್ ಧರಿಸಬೇಕು",
      language: "Kannada",
    },
    {
      unsafe: "ಹೆಲ್ಮೆಟ್ ಬೇಕಾಗಿಲ್ಲ",
      safe: "Wearing a helmet is not optional",
      language: "Kannada/English",
    },
  ];

  for (const { unsafe, safe, language } of pairedCases) {
    it(`blocks [${language}] unsafe: "${unsafe}"`, () => {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: unsafe }),
        true,
        `Expected unsafe [${language}] instruction to be rejected: ${unsafe}`,
      );
    });

    it(`allows [${language}] safe: "${safe}"`, () => {
      assert.equal(
        containsUnsafeSafetyAdvice({ ...analysis, overview: safe }),
        false,
        `Expected safe [${language}] instruction to be allowed: ${safe}`,
      );
    });
  }
});
