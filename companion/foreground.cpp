#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>
#include <string>
#include <map>
#include <cstdio>
#include <cstdlib>
#include <cwchar>

namespace {
struct App { const wchar_t* file; const char* id; };
constexpr App apps[] = {
    {L"Figma.exe","figma"}, {L"Code.exe","code"}, {L"Code - Insiders.exe","code"},
    {L"Cursor.exe","cursor"}, {L"Slack.exe","slack"}, {L"Canva.exe","canva"},
    {L"ChatGPT.exe","gpt"}, {L"Photoshop.exe","photoshop"},
    {L"Adobe Premiere Pro.exe","premiere"}, {L"Adobe Premiere.exe","premiere"},
    {L"Illustrator.exe","illustrator"}, {L"blender.exe","blender"}
};

// Only surface IDs for visible top-level windows (including minimized ones).
// No titles, paths, or game names leave this process.
constexpr const wchar_t* games[] = {
    L"VALORANT-Win64-Shipping.exe", L"cs2.exe", L"FortniteClient-Win64-Shipping.exe",
    L"GTA5.exe", L"GTA5_Enhanced.exe", L"RocketLeague.exe", L"r5apex.exe",
    L"Overwatch.exe", L"League of Legends.exe", L"dota2.exe", L"RainbowSix.exe",
    L"RobloxPlayerBeta.exe", L"eldenring.exe", L"Cyberpunk2077.exe", L"RDR2.exe",
    L"witcher3.exe", L"TslGame.exe", L"Minecraft.Windows.exe", L"cod.exe"
};
struct Snapshot {
    bool open[ARRAYSIZE(apps)]{};
    bool game = false;
    std::map<DWORD, std::wstring> names;
};
BOOL CALLBACK collect(HWND hwnd, LPARAM arg) {
    if (!IsWindowVisible(hwnd) || (GetWindowLongPtrW(hwnd,GWL_EXSTYLE) & WS_EX_TOOLWINDOW)) return TRUE;
    auto& snapshot = *reinterpret_cast<Snapshot*>(arg);
    DWORD pid = 0;
    GetWindowThreadProcessId(hwnd,&pid);
    if (!pid) return TRUE;
    auto entry = snapshot.names.try_emplace(pid);
    if (entry.second) {
        HANDLE process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
        if (!process) return TRUE;
        wchar_t path[32768];
        DWORD size = ARRAYSIZE(path);
        BOOL ok = QueryFullProcessImageNameW(process,0,path,&size);
        CloseHandle(process);
        if (!ok) return TRUE;
        const wchar_t* slash = wcsrchr(path,L'\\');
        entry.first->second = slash ? slash+1 : path;
    }
    auto name = entry.first->second.c_str();
    for (size_t i=0;i<ARRAYSIZE(apps);++i)
        if (!_wcsicmp(name,apps[i].file)) snapshot.open[i]=true;
    for (auto game : games)
        if (!_wcsicmp(name,game)) snapshot.game=true;
    return TRUE;
}

void publish() {
    static std::string previous;
    Snapshot snapshot;
    if (!EnumWindows(collect,reinterpret_cast<LPARAM>(&snapshot))) return;
    QUERY_USER_NOTIFICATION_STATE state{};
    if (SUCCEEDED(SHQueryUserNotificationState(&state)) && state==QUNS_RUNNING_D3D_FULL_SCREEN)
        snapshot.game=true;
    std::string output = snapshot.game ? "open:game" : "open:";
    for (size_t i=0;i<ARRAYSIZE(apps);++i)
        if (snapshot.open[i]) { output.push_back(','); output+=apps[i].id; }
    if (output==previous) return;
    previous=output;
    if (puts(output.c_str())==EOF || fflush(stdout)) ExitProcess(0);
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
    // Refresh background opens/closes even when the foreground stays unchanged.
    const auto timer = SetTimer(nullptr, 0, 4000, nullptr);
    MSG message;
    while (MsgWaitForMultipleObjects(1, &parent, FALSE, INFINITE, QS_ALLINPUT) == WAIT_OBJECT_0 + 1) {
        while (PeekMessageW(&message, nullptr, 0, 0, PM_REMOVE)) {
            if (message.message == WM_TIMER && message.wParam == timer) publish();
            TranslateMessage(&message);
            DispatchMessageW(&message);
        }
    }
    if (timer) KillTimer(nullptr,timer);
    UnhookWinEvent(hook);
    CloseHandle(parent);
    return 0;
}
