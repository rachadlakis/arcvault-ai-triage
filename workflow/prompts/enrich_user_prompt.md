Request {{ $json.request_id }} was classified as {{ $json.classification.category }} (priority {{ $json.classification.priority }}, confidence {{ $json.classification.confidence }}).

Extract the details from this message for the team that will handle it:

<message source="{{ $json.source }}">
{{ $json.message }}
</message>
