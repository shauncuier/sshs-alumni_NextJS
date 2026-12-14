<?php

namespace App\Http\Controllers;

use App\Support\InfoPages;
use Inertia\Inertia;
use Inertia\Response;

/** About, contact, and terms and privacy: plain pages from InfoPages. */
class InfoController extends Controller
{
    public function about(): Response
    {
        return Inertia::render('info', ['page' => InfoPages::about()]);
    }

    public function contact(): Response
    {
        return Inertia::render('info', ['page' => InfoPages::contact()]);
    }

    public function terms(): Response
    {
        return Inertia::render('info', ['page' => InfoPages::terms()]);
    }
}
