import { useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { Bi } from './bi';
import { PhoneIcon } from './icons';
import { Button, Field, Input } from './ui';

/**
 * Phone number, then a 6-digit SMS code. Posts to /login/code and /login/verify;
 * the server decides where to go next (signed in, or on to the donor form).
 */
export function PhoneVerify({ codeSentTo }: { codeSentTo?: string | null }) {
    const [step, setStep] = useState<'phone' | 'code'>(
        codeSentTo ? 'code' : 'phone',
    );
    const [cooldown, setCooldown] = useState(0);
    const phone = useForm({ phone: codeSentTo ?? '' });
    const code = useForm({ phone: codeSentTo ?? '', code: '' });
    const codeRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (cooldown <= 0) return;
        const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
        return () => clearTimeout(t);
    }, [cooldown]);

    useEffect(() => {
        if (step === 'code') codeRef.current?.focus();
    }, [step]);

    function sendCode(e?: React.FormEvent) {
        e?.preventDefault();
        phone.post('/login/code', {
            preserveScroll: true,
            onSuccess: () => {
                code.setData('phone', phone.data.phone);
                setStep('code');
                setCooldown(60);
            },
        });
    }

    function verify(e: React.FormEvent) {
        e.preventDefault();
        code.post('/login/verify', { preserveScroll: true });
    }

    if (step === 'phone') {
        return (
            <form onSubmit={sendCode} className="flex flex-col gap-4">
                <Field
                    label="মোবাইল নম্বর"
                    en="Mobile number"
                    htmlFor="phone"
                    error={phone.errors.phone}
                >
                    <div className="relative">
                        <PhoneIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
                        <Input
                            id="phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            placeholder="01XXXXXXXXX"
                            className="pl-11 text-lg tracking-wide"
                            value={phone.data.phone}
                            onChange={(e) =>
                                phone.setData('phone', e.target.value)
                            }
                            aria-invalid={!!phone.errors.phone}
                            required
                            autoFocus
                        />
                    </div>
                </Field>
                <Button type="submit" size="lg" disabled={phone.processing}>
                    <Bi
                        bn="কোড পাঠান"
                        en="Send code"
                        enClassName="text-white/80"
                    />
                </Button>
            </form>
        );
    }

    return (
        <form onSubmit={verify} className="flex flex-col gap-4">
            <p className="text-sm text-muted">
                <Bi
                    bn={
                        <>
                            <b className="text-ink tabular-nums">
                                {code.data.phone}
                            </b>{' '}
                            নম্বরে ৬ সংখ্যার কোড পাঠানো হয়েছে।
                        </>
                    }
                    en="We sent a 6-digit code."
                />
            </p>
            <Field
                label="কোড"
                en="Code"
                htmlFor="code"
                error={code.errors.code || code.errors.phone}
            >
                <Input
                    ref={codeRef}
                    id="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9০-৯]*"
                    maxLength={6}
                    placeholder="••••••"
                    className="text-center text-2xl font-bold tracking-[0.5em]"
                    value={code.data.code}
                    onChange={(e) =>
                        code.setData('code', e.target.value.replace(/\s/g, ''))
                    }
                    aria-invalid={!!code.errors.code}
                    required
                />
            </Field>
            <Button
                type="submit"
                size="lg"
                disabled={code.processing || code.data.code.length < 6}
            >
                <Bi bn="নিশ্চিত করুন" en="Confirm" enClassName="text-white/80" />
            </Button>
            <div className="flex items-center justify-between text-sm">
                <button
                    type="button"
                    className="font-medium text-forest-700 underline-offset-4 hover:underline"
                    onClick={() => setStep('phone')}
                >
                    নম্বর বদলান <small lang="en">Change number</small>
                </button>
                <button
                    type="button"
                    className="font-medium text-forest-700 underline-offset-4 hover:underline disabled:text-muted disabled:no-underline"
                    disabled={cooldown > 0 || phone.processing}
                    onClick={() => sendCode()}
                >
                    {cooldown > 0 ? `আবার পাঠান (${cooldown})` : 'আবার পাঠান'}{' '}
                    <small lang="en">Resend</small>
                </button>
            </div>
        </form>
    );
}
