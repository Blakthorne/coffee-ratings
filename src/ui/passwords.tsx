// The fields for choosing a password, the same wherever one is chosen: when it is offered on
// the way in, and in Settings.
import { PASSWORD_HINT } from '../accounts/passwords.ts';
import { type FormState, ShowPassword, TextField } from './fields.tsx';

/**
 * `email` is whose password it is: never shown, but a password manager needs it to keep
 * the password under the right name.
 */
export function NewPassword(props: { form: FormState; label: string; email: string }) {
  return (
    <>
      <input type="email" name="username" value={props.email} autocomplete="username" readonly hidden />
      <TextField
        form={props.form}
        name="password"
        label={props.label}
        type="password"
        autocomplete="new-password"
        hint={PASSWORD_HINT}
      />
      <ShowPassword field="password" />
    </>
  );
}
