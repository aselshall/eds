// Starter activities. For class use, edit them on the instructor page instead of here.
window.STARTER_QUIZZES = [{
  title: "Quiz 1: lists and loops", kind: "quiz",
  qs: [
    {type:"mc", prompt:"What does this print?", code:"counts = [1200, 0, 350000, 98000]\nprint(counts[1])",
     options:["1200","0","350000","It raises an IndexError"], a:1, secs:45,
     why:"Python counts positions from 0, so `counts[1]` is the second value."},
    {type:"mc", prompt:"Which values does this print?", code:"counts = [1200, 0, 350000, 98000]\nprint(counts[1:3])",
     options:["[1200, 0, 350000]","[0, 350000]","[0, 350000, 98000]","[1200, 0]"], a:1, secs:45,
     why:"A slice includes the start position and stops before the end position: positions 1 and 2."},
    {type:"num", prompt:"What number does this print?", code:"total = 0\nfor days in [10, 20, 30]:\n    total = total + days\nprint(total)",
     a:60, tol:0, secs:60, why:"The loop adds each value to `total`: 10, then 30, then 60."},
    {type:"line", prompt:"This should print the mean cell count, but the result is wrong. Tap the line with the error.",
     code:"counts = [1200, 0, 350000, 98000]\ntotal = 0\nfor c in counts:\n    total = c\nmean = total / len(counts)\nprint(mean)",
     a:4, secs:90, why:"Line 4 replaces `total` instead of adding to it, so it prints 24500 instead of 112300. It should be `total = total + c`."},
    {type:"line", prompt:"This should print each site with its position. Tap the line with the error, or choose “No error”.",
     code:"sites = [\"Naples\", \"Sanibel\", \"Venice\"]\nfor i in range(len(sites)):\n    print(i, sites[i])",
     a:0, secs:75, why:"The code is correct. `range(len(sites))` gives 0, 1 and 2, which are all valid positions."},
    {type:"mc", prompt:"In this list, 0 was typed in for a week when nobody took a sample. How does that affect the mean cell count?",
     code:"counts = [1200, 0, 350000, 98000]\nmean = sum(counts) / len(counts)",
     options:["The mean is too low","The mean is too high","The mean is unaffected","The code crashes"], a:0, secs:60,
     why:"The missing week counts as a real zero. The code runs, but the science is wrong: 112300 instead of about 149733 from the three sampled weeks."},
    {type:"para", prompt:"In one sentence: how would you check whether a 0 in this dataset is a real zero or a missing sample?", code:"", secs:120,
     why:"For example, check the sampling log or the original file, or look for sample dates and quality flags."}
  ]
}, {
  title: "Exit ticket", kind: "ticket",
  qs: [
    {type:"scale", prompt:"How well did you understand today's class?", min:1, max:5, low:"Not yet", high:"Very well"},
    {type:"para", prompt:"What is the most important thing you learned today?"},
    {type:"para", prompt:"What is still unclear?"},
    {type:"cloud", prompt:"Describe today's class in one to three words or phrases.", max:3}
  ]
}, {
  title: "Try every question type", kind: "quiz",
  qs: [
    {type:"mc", prompt:"Multiple choice: which Python type holds an ordered list of values?", options:["list","int","bool"], a:0, secs:0, why:"A `list` keeps its values in order."},
    {type:"cb", prompt:"Checkboxes: which of these are valid Python variable names?", options:["cell_count","2nd_site","site2","mean-count"], a:[0,2], secs:0, why:"Names can't start with a digit or contain a hyphen."},
    {type:"dd", prompt:"Dropdown: which library works with tables of data?", options:["pandas","math","random"], a:0, secs:0, why:""},
    {type:"text", prompt:"Short answer: which function gives the number of items in a list?", a:["len","len()"], secs:0, why:"For example, `len(counts)`."},
    {type:"para", prompt:"Paragraph: why might two monitoring sites report different cell counts on the same day?", secs:0, why:""},
    {type:"cloud", prompt:"Word cloud: what comes to mind when you hear \u201cred tide\u201d?", max:3, secs:0, why:""},
    {type:"line", prompt:"Find the error line: this should print the largest value.", code:"counts = [1200, 0, 350000]\nlargest = min(counts)\nprint(largest)", a:2, secs:0, why:"Line 2 uses `min` where it needs `max`."},
    {type:"num", prompt:"Number: what is `7 // 2` in Python?", a:3, tol:0, secs:0, why:"`//` divides and rounds down."},
    {type:"scale", prompt:"Linear scale: how comfortable are you reading Python?", min:1, max:5, low:"Not at all", high:"Very", secs:0, why:""},
    {type:"rating", prompt:"Star rating: how useful was today's video?", max:5, secs:0, why:""},
    {type:"grid", prompt:"Multiple choice grid: how confident are you with each topic?", rows:["Lists","Loops","Slicing"], cols:["Low","Medium","High"], secs:0, why:""},
    {type:"cbgrid", prompt:"Checkbox grid: what have you used for each task?", rows:["Homework","Projects"], cols:["Notes","Textbook","AI assistant"], secs:0, why:""},
    {type:"date", prompt:"Date: when did you last visit the beach?", secs:0, why:""},
    {type:"time", prompt:"Time: when do you usually start studying?", secs:0, why:""}
  ]
}];
