/** Format and length checks for the name and the topic. Safety checks come in Iteration 4. */

const NAME_PATTERN = /^[\p{L}' -]+$/u;

export function isValidName(raw: string): boolean {
  const name = raw.trim();
  return name.length >= 1 && name.length <= 20 && NAME_PATTERN.test(name);
}

export function isValidTopic(raw: string): boolean {
  const topic = raw.trim();
  return topic.length >= 3 && topic.length <= 120;
}
