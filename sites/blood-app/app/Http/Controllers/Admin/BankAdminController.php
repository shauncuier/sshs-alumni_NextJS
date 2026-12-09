<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\BloodBank;
use App\Support\Blood;
use App\Support\Districts;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class BankAdminController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/banks', [
            'banks' => BloodBank::orderBy('district')->orderBy('name')->get()->map(fn (BloodBank $b) => $b->only(['id', 'name', 'name_bn', 'type', 'district', 'address', 'hours', 'is_24h', 'map_url', 'verified', 'active']) + [
                'phones' => implode(', ', $b->phones ?? []),
                'district_name' => Districts::bangla($b->district),
            ]),
            'districts' => Districts::forSelect(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $b = BloodBank::create($this->data($request));
        AuditLog::record('bank.create', $b, ['name' => $b->name]);

        return back()->with('success', 'যোগ হয়েছে। / Added.');
    }

    public function update(Request $request, BloodBank $bank): RedirectResponse
    {
        $bank->update($this->data($request));
        AuditLog::record('bank.update', $bank, ['name' => $bank->name]);

        return back()->with('success', 'সংরক্ষিত। / Saved.');
    }

    public function destroy(BloodBank $bank): RedirectResponse
    {
        AuditLog::record('bank.delete', $bank, ['name' => $bank->name]);
        $bank->delete();

        return back()->with('success', 'মুছে ফেলা হয়েছে। / Deleted.');
    }

    private function data(Request $request): array
    {
        $d = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'name_bn' => ['nullable', 'string', 'max:150'],
            'type' => ['required', Rule::in(['blood_bank', 'hospital', 'organization'])],
            'district' => ['required', Rule::in(array_keys(Districts::all()))],
            'address' => ['nullable', 'string', 'max:255'],
            'phones' => ['nullable', 'string', 'max:200'],
            'hours' => ['nullable', 'string', 'max:100'],
            'is_24h' => ['boolean'],
            'map_url' => ['nullable', 'url:https', 'max:500'],
            'verified' => ['boolean'],
            'active' => ['boolean'],
        ]);
        $phones = collect(preg_split('/[,\s]+/', (string) ($d['phones'] ?? '')))->filter()->map(function ($p) {
            $n = Blood::normalizePhone($p);

            return $n ?? preg_replace('/[^\d+\-]/', '', Blood::asciiDigits($p));
        })->filter()->unique()->values()->all();
        $d['phones'] = $phones;

        return $d;
    }
}
