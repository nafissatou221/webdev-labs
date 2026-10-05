1 **Think.** `cleanEmail` returns a new string. After `const e = " A@B.org "; cleanEmail(e);`, what is the value of `e`? Why?
--> e is a@b.org because cleanEmail(e) trimed it and made it lower case.

2 **Think.** In TODO 1, what goes wrong if you test `grade >= 10` **first**? Try it with `letter(17)`.
--> If we test grade>=10 first, letter(17) would return "D" instead of "A" because it will be te first checking and it will be true since 17is greater than 10.

3 **Think.** Why does `withPrice` need the spread syntax? What would happen to `products[0]` if you wrote `product.price = newPrice; return product;`?
--> We need the spread syntax so that it add the new product to those who were already there.Product[0] would change.

4 **Think.** In TODO 1, try `"title"` without the `#`. The `<h1>` does not change, but look at the browser tab. Which element did `querySelector` find, and why?
--> It found the old title, the query selector found nothing because it chose a class while title was not.

5 **Think.** Add a sixth meal to the `meals` array, without touching the HTML. What changes on the page, and why is building the page from data useful?
--> The number of meal increased and appears in the page.It is useful to build the page from data so that we won't need to change the html manualy.

6 **Think.** Suppose you move the code of TODO 1 into a function `addOne()`, and then write `plus.addEventListener("click", addOne());` with parentheses. What happens, and why? (Lecture 5 §27)
It will run immediatly without waiting for the button to be clicked because addOne() calls the function immediatly.

7 **Think.** Comment out TODO 1 and submit a name. What happens to the page and to your list? Why?
The name appears and the page reloads automatically so the name disapear.