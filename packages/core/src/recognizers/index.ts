import type { Recognizer } from '../types.js';
import { emailRecognizer } from './email.js';
import { phoneRecognizer } from './phone.js';
import { postalCodeRecognizer } from './postal-code.js';
import { sinRecognizer } from './sin.js';

export { emailRecognizer, phoneRecognizer, postalCodeRecognizer, sinRecognizer };

export const defaultRecognizers: readonly Recognizer[] = [
  sinRecognizer,
  postalCodeRecognizer,
  emailRecognizer,
  phoneRecognizer,
];
