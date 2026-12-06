import { expect, test } from "bun:test";
import { moduleFor, question } from "./content";
import { exposureKey } from "./families";
import { teachingMatchesMisconception } from "./hypotheses";
import { probeReading } from "./reasoning";
import { teachingEligibility } from "./teaching-contract";

const cases = [
  ["metal_outside_cavity", "amshell:18,3,1", "6174"],
  ["metal_outside_cavity", "amshell:4,1,1", "250/3"],
  ["metal_outside_cavity", "amshell:4,4,1", "1024/3"],
  ["metal_outside_cavity", "amshell:5,2,0", "1372/3"],
  ["metal_outside_cavity", "amshell:5,4,0", "972"],
  ["metal_outside_cavity", "amshell:6,2,0", "2048/3"],
  ["metal_outside_cavity", "amshell:6,4,0", "4000/3"],
  ["scale_base_and_height", "amsarea:0,2,5,15", "150"],
  ["recover_length_scale", "amsarea:1,3,8,2", "64"],
  ["recover_length_scale", "amsarea:1,8,9,7", "81/2"],
  ["label_legs_from_theta", "anratio:2,3,1,4", "1√10/3"],
  ["label_legs_from_theta", "anratio:2,6,1,4", "1√37/6"],
  ["label_legs_from_theta", "anratio:2,6,7,0", "7√85/85"],
];

for (const [id, instance, wrong] of cases) {
  test(`${id} reads the observed response on ${instance}`, () => {
    const original = "gen:" + instance;
    const competency = question(original).competency;
    const module = moduleFor(competency)!;
    const strategy = module.strategies.find(s => s.id === id)!;
    const bug = strategy.addresses!;
    expect(probeReading(original, bug, wrong).reading).toBe("predicted");
    expect(probeReading(original, bug, question(original).answer).reading).toBe("correct");
    expect(teachingMatchesMisconception(strategy, original, bug, competency, competency)).toBe(true);
    expect(teachingMatchesMisconception(strategy, original, "unrelated", competency, competency)).toBe(false);
    expect(strategy.requiresEducatorApproval).toBe(true);
    expect(teachingEligibility(module, strategy)).toMatchObject({ eligible: true, checked: true, violations: [] });
    expect(new Set([original, strategy.guided, strategy.check, strategy.screens[0].instance!].map(exposureKey)).size).toBe(4);
    for (const fresh of [strategy.guided, strategy.check]) expect(probeReading(fresh, bug).discriminates).toBe(true);
  });
}

for (const [strategyId, outside] of [
  ["metal_outside_cavity", "gen:amshell:3,3,2"],
  ["scale_base_and_height", "gen:amsarea:1,2,3,4"],
  ["recover_length_scale", "gen:amsarea:0,2,3,4"],
  ["label_legs_from_theta", "gen:anratio:0,3,5,1"],
]) {
  test(`${strategyId} refuses an out-of-scope task`, () => {
    const competency = question(outside).competency;
    const strategy = moduleFor(competency)!.strategies.find(s => s.id === strategyId)!;
    expect(teachingMatchesMisconception(strategy, outside, strategy.addresses!, competency, competency)).toBe(false);
  });
}
