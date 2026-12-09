{{ $title }}

@foreach ($lines as $line)
{{ $line }}
@endforeach
@if ($url)

{{ $url }}
@endif
