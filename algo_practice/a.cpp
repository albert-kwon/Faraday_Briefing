//내가 짠 코드는 아니지만, 저장하기 위해 제출해둔다
//배울점이 많은 코드다.
#include <iostream>
#include <string>

using namespace std;

int main() {
    int n;
    cin >> n;

    while (n--) { //반복문 아이디어 상당히 좋다. 하나씩 빼면서 하는거.
      //for문 보다 훨씬 간결하다.
        string s; //최적화된 코드를 보면 대부분 한 변수를 재활용 한다.
        cin >> s;

        int cnt = 0;
        bool ok = true;
        //불리안 쓸 생각을 별로 안했는데, 깔끔하고 가독성을 높이려면
        //쓰는 것이 좋아보인다.

        for (char c : s) { //여기 파트 복습이 필요하다. 처음 보는데 엄청 깔끔끔
            if (c == '(') cnt++;
            else cnt--;

            if (cnt < 0) {
                ok = false;
                break;
            }
        }

        if (cnt != 0) ok = false;

        if (ok) cout << "YES\n";
        else cout << "NO\n";
    }

    return 0;
}