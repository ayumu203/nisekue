namespace server.domain.tutorial;

/// <summary>
/// チュートリアルの吹き出し 1 つ分の文言（tutorial_messages.csv の 1 行）。
/// </summary>
/// <param name="StepKey">吹き出しの ID（クライアントがこの値で引く）。</param>
/// <param name="Guide">話すキャラの ID。</param>
/// <param name="Message">本文。改行を含んでよい。</param>
/// <param name="DismissLabel">ボタンの文言。空ならクライアントの既定の文言を使う。</param>
public sealed record TutorialMessage(string StepKey, string Guide, string Message, string? DismissLabel);
