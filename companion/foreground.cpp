#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <cstdio>
#include <cstdlib>
#include <cwchar>

namespace {
struct App { const wchar_t* file; const char* id; };
constexpr App apps[] = {
    {L"Figma.exe","figma"}, {L"Code.exe","code"}, {L"Code - Insiders.exe","code"},
    {L"Cursor.exe","cursor"}, {L"Slack.exe","slack"}, {L"Canva.exe","canva"},
    {L"ChatGPT.exe","gpt"}, {L"Photoshop.exe","photoshop"}
};

const char* foregroundId() {
    DWORD pid = 0;
    GetWindowThreadProcessId(GetForegroundWindow(), &pid);
    if (!pid) return "";
    HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!process) return "";
    wchar_t path[32768];
    DWORD size = ARRAYSIZE(path);
    BOOL ok = QueryFullProcessImageNameW(process, 0, path, &size);
    CloseHandle(process);
    if (!ok) return "";
    const wchar_t* slash = wcsrchr(path, L'\\');
    for (const auto& app : apps)
        if (!_wcsicmp(slash ? slash + 1 : path, app.file)) return app.id;
    return "";
}

void publish() {
    static const char* previous = nullptr;
    const char* current = foregroundId();
    if (previous && !lstrcmpA(previous, current)) return;
    previous = current;
    if (puts(*current ? current : "none") == EOF || fflush(stdout)) ExitProcess(0);
}
void CALLBACK changed(HWINEVENTHOOK, DWORD, HWND, LONG, LONG, DWORD, DWORD) { publish(); }
}

int main(int argc, char** argv) {
    if (argc != 2) return 1;
    HANDLE parent = OpenProcess(SYNCHRONIZE, FALSE, strtoul(argv[1], nullptr, 10));
    if (!parent) return 2;
    auto hook = SetWinEventHook(EVENT_SYSTEM_FOREGROUND, EVENT_SYSTEM_FOREGROUND,
                                nullptr, changed, 0, 0, WINEVENT_OUTOFCONTEXT);
    if (!hook) { CloseHandle(parent); return 3; }
    publish();
    MSG message;
    while (MsgWaitForMultipleObjects(1, &parent, FALSE, INFINITE, QS_ALLINPUT) == WAIT_OBJECT_0 + 1) {
        while (PeekMessageW(&message, nullptr, 0, 0, PM_REMOVE)) {
            TranslateMessage(&message);
            DispatchMessageW(&message);
        }
    }
    UnhookWinEvent(hook);
    CloseHandle(parent);
    return 0;
}
