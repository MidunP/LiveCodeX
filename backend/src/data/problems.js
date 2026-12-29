/**
 * Canonical problem library with public examples + server-side private test cases.
 * Private test cases and expected outputs MUST NEVER be sent to the frontend bundle.
 */

export const SUPPORTED_LANGUAGES = ["javascript", "python", "java"];

/**
 * @typedef {{
 *   input: unknown[],
 *   expected: unknown,
 *   displayInput: string,
 *   displayOutput: string,
 *   isPublic: boolean,
 *   explanation?: string
 * }} ProblemTestCase
 */

/**
 * @typedef {{
 *   id: string,
 *   title: string,
 *   difficulty: "easy" | "medium" | "hard",
 *   categories: string[],
 *   category: string,
 *   description: { text: string, notes: string[] },
 *   examples: Array<{ input: string, output: string, explanation?: string }>,
 *   constraints: string[],
 *   functionName: string,
 *   paramTypes: string[],
 *   returnType: string,
 *   inPlaceParamIndex?: number,
 *   comparisonStrategy: "exact" | "unorderedArray" | "nestedArray" | "floatTolerance" | "boolean" | "string" | "number",
 *   floatTolerance?: number,
 *   timeLimitMs: number,
 *   memoryLimitKb: number,
 *   starterCode: Record<string, string>,
 *   testCases: ProblemTestCase[]
 * }} ProblemDefinition
 */

/** @type {Record<string, ProblemDefinition>} */
export const PROBLEMS = {
  "two-sum": {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "easy",
    categories: ["Array", "Hash Table"],
    category: "Array • Hash Table",
    description: {
      text: "Given an array of integers nums and an integer target, return indices of the two numbers in the array such that they add up to target.",
      notes: [
        "You may assume that each input would have exactly one solution, and you may not use the same element twice.",
        "You can return the answer in any order.",
      ],
    },
    examples: [
      {
        input: "nums = [2, 7, 11, 15], target = 9",
        output: "[0, 1]",
        explanation: "Because nums[0] + nums[1] == 9, we return [0, 1].",
      },
      {
        input: "nums = [3, 2, 4], target = 6",
        output: "[1, 2]",
      },
      {
        input: "nums = [3, 3], target = 6",
        output: "[0, 1]",
      },
    ],
    constraints: [
      "2 <= nums.length <= 10^4",
      "-10^9 <= nums[i] <= 10^9",
      "-10^9 <= target <= 10^9",
      "Only one valid answer exists",
    ],
    functionName: "twoSum",
    paramTypes: ["int[]", "int"],
    returnType: "int[]",
    comparisonStrategy: "unorderedArray",
    timeLimitMs: 3000,
    memoryLimitKb: 131072,
    starterCode: {
      javascript: `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number[]}
 */
function twoSum(nums, target) {
  // Write your solution here
  return [];
}`,
      python: `def twoSum(nums, target):
    # Write your solution here
    return []`,
      java: `import java.util.*;

class Solution {
    public static int[] twoSum(int[] nums, int target) {
        // Write your solution here
        return new int[0];
    }
}`,
    },
    testCases: [
      {
        input: [[2, 7, 11, 15], 9],
        expected: [0, 1],
        displayInput: "nums = [2, 7, 11, 15], target = 9",
        displayOutput: "[0, 1]",
        isPublic: true,
        explanation: "nums[0] + nums[1] == 9",
      },
      {
        input: [[3, 2, 4], 6],
        expected: [1, 2],
        displayInput: "nums = [3, 2, 4], target = 6",
        displayOutput: "[1, 2]",
        isPublic: true,
      },
      {
        input: [[3, 3], 6],
        expected: [0, 1],
        displayInput: "nums = [3, 3], target = 6",
        displayOutput: "[0, 1]",
        isPublic: true,
      },
      {
        input: [[-1, -2, -3, -4, -5], -8],
        expected: [2, 4],
        displayInput: "nums = [-1, -2, -3, -4, -5], target = -8",
        displayOutput: "[2, 4]",
        isPublic: false,
      },
      {
        input: [[0, 4, 3, 0], 0],
        expected: [0, 3],
        displayInput: "nums = [0, 4, 3, 0], target = 0",
        displayOutput: "[0, 3]",
        isPublic: false,
      },
      {
        input: [[1000000000, -1000000000, 5, 7], 12],
        expected: [2, 3],
        displayInput: "nums = [1000000000, -1000000000, 5, 7], target = 12",
        displayOutput: "[2, 3]",
        isPublic: false,
      },
    ],
  },

  "reverse-string": {
    id: "reverse-string",
    title: "Reverse String",
    difficulty: "easy",
    categories: ["String", "Two Pointers"],
    category: "String • Two Pointers",
    description: {
      text: "Write a function that reverses a string. The input string is given as an array of characters s.",
      notes: ["You must do this by modifying the input array in-place with O(1) extra memory."],
    },
    examples: [
      {
        input: 's = ["h","e","l","l","o"]',
        output: '["o","l","l","e","h"]',
      },
      {
        input: 's = ["H","a","n","n","a","h"]',
        output: '["h","a","n","n","a","H"]',
      },
    ],
    constraints: ["1 <= s.length <= 10^5", "s[i] is a printable ASCII character"],
    functionName: "reverseString",
    paramTypes: ["char[]"],
    returnType: "void",
    inPlaceParamIndex: 0,
    comparisonStrategy: "exact",
    timeLimitMs: 3000,
    memoryLimitKb: 131072,
    starterCode: {
      javascript: `/**
 * @param {string[]} s
 * @return {void} Do not return anything, modify s in-place instead.
 */
function reverseString(s) {
  // Write your solution here
}`,
      python: `def reverseString(s):
    # Modify s in-place
    pass`,
      java: `class Solution {
    public static void reverseString(char[] s) {
        // Modify s in-place
    }
}`,
    },
    testCases: [
      {
        input: [["h", "e", "l", "l", "o"]],
        expected: ["o", "l", "l", "e", "h"],
        displayInput: 's = ["h","e","l","l","o"]',
        displayOutput: '["o","l","l","e","h"]',
        isPublic: true,
      },
      {
        input: [["H", "a", "n", "n", "a", "h"]],
        expected: ["h", "a", "n", "n", "a", "H"],
        displayInput: 's = ["H","a","n","n","a","h"]',
        displayOutput: '["h","a","n","n","a","H"]',
        isPublic: true,
      },
      {
        input: [["a"]],
        expected: ["a"],
        displayInput: 's = ["a"]',
        displayOutput: '["a"]',
        isPublic: false,
      },
      {
        input: [["1", "2", "3", "4"]],
        expected: ["4", "3", "2", "1"],
        displayInput: 's = ["1","2","3","4"]',
        displayOutput: '["4","3","2","1"]',
        isPublic: false,
      },
    ],
  },

  "valid-palindrome": {
    id: "valid-palindrome",
    title: "Valid Palindrome",
    difficulty: "easy",
    categories: ["String", "Two Pointers"],
    category: "String • Two Pointers",
    description: {
      text: "A phrase is a palindrome if, after converting all uppercase letters into lowercase letters and removing all non-alphanumeric characters, it reads the same forward and backward. Alphanumeric characters include letters and numbers.",
      notes: ["Given a string s, return true if it is a palindrome, or false otherwise."],
    },
    examples: [
      {
        input: 's = "A man, a plan, a canal: Panama"',
        output: "true",
        explanation: '"amanaplanacanalpanama" is a palindrome.',
      },
      {
        input: 's = "race a car"',
        output: "false",
        explanation: '"raceacar" is not a palindrome.',
      },
      {
        input: 's = " "',
        output: "true",
        explanation: 'After removing non-alphanumeric characters, s is "" which is a palindrome.',
      },
    ],
    constraints: ["1 <= s.length <= 2 * 10^5", "s consists only of printable ASCII characters"],
    functionName: "isPalindrome",
    paramTypes: ["string"],
    returnType: "boolean",
    comparisonStrategy: "boolean",
    timeLimitMs: 3000,
    memoryLimitKb: 131072,
    starterCode: {
      javascript: `/**
 * @param {string} s
 * @return {boolean}
 */
function isPalindrome(s) {
  // Write your solution here
  return false;
}`,
      python: `def isPalindrome(s):
    # Write your solution here
    return False`,
      java: `class Solution {
    public static boolean isPalindrome(String s) {
        // Write your solution here
        return false;
    }
}`,
    },
    testCases: [
      {
        input: ["A man, a plan, a canal: Panama"],
        expected: true,
        displayInput: 's = "A man, a plan, a canal: Panama"',
        displayOutput: "true",
        isPublic: true,
      },
      {
        input: ["race a car"],
        expected: false,
        displayInput: 's = "race a car"',
        displayOutput: "false",
        isPublic: true,
      },
      {
        input: [" "],
        expected: true,
        displayInput: 's = " "',
        displayOutput: "true",
        isPublic: true,
      },
      {
        input: ["0P"],
        expected: false,
        displayInput: 's = "0P"',
        displayOutput: "false",
        isPublic: false,
      },
      {
        input: ["ab_a"],
        expected: true,
        displayInput: 's = "ab_a"',
        displayOutput: "true",
        isPublic: false,
      },
      {
        input: ["12321"],
        expected: true,
        displayInput: 's = "12321"',
        displayOutput: "true",
        isPublic: false,
      },
    ],
  },

  "maximum-subarray": {
    id: "maximum-subarray",
    title: "Maximum Subarray",
    difficulty: "medium",
    categories: ["Array", "Dynamic Programming"],
    category: "Array • Dynamic Programming",
    description: {
      text: "Given an integer array nums, find the contiguous subarray with the largest sum, and return its sum.",
      notes: [
        "Follow up: If you have figured out the O(n) solution, try coding another solution using the divide and conquer approach.",
      ],
    },
    examples: [
      {
        input: "nums = [-2,1,-3,4,-1,2,1,-5,4]",
        output: "6",
        explanation: "The subarray [4,-1,2,1] has the largest sum 6.",
      },
      {
        input: "nums = [1]",
        output: "1",
        explanation: "The subarray [1] has the largest sum 1.",
      },
      {
        input: "nums = [5,4,-1,7,8]",
        output: "23",
        explanation: "The subarray [5,4,-1,7,8] has the largest sum 23.",
      },
    ],
    constraints: ["1 <= nums.length <= 10^5", "-10^4 <= nums[i] <= 10^4"],
    functionName: "maxSubArray",
    paramTypes: ["int[]"],
    returnType: "int",
    comparisonStrategy: "number",
    timeLimitMs: 3000,
    memoryLimitKb: 131072,
    starterCode: {
      javascript: `/**
 * @param {number[]} nums
 * @return {number}
 */
function maxSubArray(nums) {
  // Write your solution here
  return 0;
}`,
      python: `def maxSubArray(nums):
    # Write your solution here
    return 0`,
      java: `class Solution {
    public static int maxSubArray(int[] nums) {
        // Write your solution here
        return 0;
    }
}`,
    },
    testCases: [
      {
        input: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]],
        expected: 6,
        displayInput: "nums = [-2,1,-3,4,-1,2,1,-5,4]",
        displayOutput: "6",
        isPublic: true,
      },
      {
        input: [[1]],
        expected: 1,
        displayInput: "nums = [1]",
        displayOutput: "1",
        isPublic: true,
      },
      {
        input: [[5, 4, -1, 7, 8]],
        expected: 23,
        displayInput: "nums = [5,4,-1,7,8]",
        displayOutput: "23",
        isPublic: true,
      },
      {
        input: [[-5, -2, -8, -1, -4]],
        expected: -1,
        displayInput: "nums = [-5,-2,-8,-1,-4]",
        displayOutput: "-1",
        isPublic: false,
      },
      {
        input: [[-2, -1]],
        expected: -1,
        displayInput: "nums = [-2,-1]",
        displayOutput: "-1",
        isPublic: false,
      },
    ],
  },

  "container-with-most-water": {
    id: "container-with-most-water",
    title: "Container With Most Water",
    difficulty: "medium",
    categories: ["Array", "Two Pointers"],
    category: "Array • Two Pointers",
    description: {
      text: "You are given an integer array height of length n. There are n vertical lines drawn such that the two endpoints of the ith line are (i, 0) and (i, height[i]).",
      notes: [
        "Find two lines that together with the x-axis form a container, such that the container contains the most water.",
        "Return the maximum amount of water a container can store.",
        "Notice that you may not slant the container.",
      ],
    },
    examples: [
      {
        input: "height = [1,8,6,2,5,4,8,3,7]",
        output: "49",
        explanation: "Lines at indices 1 and 8 hold min(8, 7) * (8 - 1) = 49.",
      },
      {
        input: "height = [1,1]",
        output: "1",
      },
    ],
    constraints: ["n == height.length", "2 <= n <= 10^5", "0 <= height[i] <= 10^4"],
    functionName: "maxArea",
    paramTypes: ["int[]"],
    returnType: "int",
    comparisonStrategy: "number",
    timeLimitMs: 3000,
    memoryLimitKb: 131072,
    starterCode: {
      javascript: `/**
 * @param {number[]} height
 * @return {number}
 */
function maxArea(height) {
  // Write your solution here
  return 0;
}`,
      python: `def maxArea(height):
    # Write your solution here
    return 0`,
      java: `class Solution {
    public static int maxArea(int[] height) {
        // Write your solution here
        return 0;
    }
}`,
    },
    testCases: [
      {
        input: [[1, 8, 6, 2, 5, 4, 8, 3, 7]],
        expected: 49,
        displayInput: "height = [1,8,6,2,5,4,8,3,7]",
        displayOutput: "49",
        isPublic: true,
      },
      {
        input: [[1, 1]],
        expected: 1,
        displayInput: "height = [1,1]",
        displayOutput: "1",
        isPublic: true,
      },
      {
        input: [[4, 3, 2, 1, 4]],
        expected: 16,
        displayInput: "height = [4,3,2,1,4]",
        displayOutput: "16",
        isPublic: false,
      },
      {
        input: [[0, 2]],
        expected: 0,
        displayInput: "height = [0,2]",
        displayOutput: "0",
        isPublic: false,
      },
      {
        input: [[2, 3, 4, 5, 18, 17, 6]],
        expected: 17,
        displayInput: "height = [2,3,4,5,18,17,6]",
        displayOutput: "17",
        isPublic: false,
      },
    ],
  },

  "valid-parentheses": {
    id: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "easy",
    categories: ["String", "Stack"],
    category: "String • Stack",
    description: {
      text: "Given a string s containing just the characters '(', ')', '{', '}', '[' and ']', determine if the input string is valid.",
      notes: [
        "Open brackets must be closed by the same type of brackets.",
        "Open brackets must be closed in the correct order.",
        "Every close bracket has a corresponding open bracket of the same type.",
      ],
    },
    examples: [
      { input: 's = "()"', output: "true" },
      { input: 's = "()[]{}"', output: "true" },
      { input: 's = "(]"', output: "false" },
    ],
    constraints: ["1 <= s.length <= 10^4", "s consists of parentheses only '()[]{}'"],
    functionName: "isValid",
    paramTypes: ["string"],
    returnType: "boolean",
    comparisonStrategy: "boolean",
    timeLimitMs: 3000,
    memoryLimitKb: 131072,
    starterCode: {
      javascript: `/**
 * @param {string} s
 * @return {boolean}
 */
function isValid(s) {
  // Write your solution here
  return false;
}`,
      python: `def isValid(s):
    # Write your solution here
    return False`,
      java: `import java.util.*;

class Solution {
    public static boolean isValid(String s) {
        // Write your solution here
        return false;
    }
}`,
    },
    testCases: [
      {
        input: ["()"],
        expected: true,
        displayInput: 's = "()"',
        displayOutput: "true",
        isPublic: true,
      },
      {
        input: ["()[]{}"],
        expected: true,
        displayInput: 's = "()[]{}"',
        displayOutput: "true",
        isPublic: true,
      },
      {
        input: ["(]"],
        expected: false,
        displayInput: 's = "(]"',
        displayOutput: "false",
        isPublic: true,
      },
      {
        input: ["([)]"],
        expected: false,
        displayInput: 's = "([)]"',
        displayOutput: "false",
        isPublic: false,
      },
      {
        input: ["{[]}"],
        expected: true,
        displayInput: 's = "{[]}"',
        displayOutput: "true",
        isPublic: false,
      },
      {
        input: ["("],
        expected: false,
        displayInput: 's = "("',
        displayOutput: "false",
        isPublic: false,
      },
    ],
  },

  "best-time-to-buy-and-sell-stock": {
    id: "best-time-to-buy-and-sell-stock",
    title: "Best Time to Buy and Sell Stock",
    difficulty: "easy",
    categories: ["Array", "Dynamic Programming"],
    category: "Array • Dynamic Programming",
    description: {
      text: "You are given an array prices where prices[i] is the price of a given stock on the ith day. You want to maximize your profit by choosing a single day to buy one stock and choosing a different day in the future to sell that stock.",
      notes: [
        "Return the maximum profit you can achieve from this transaction. If you cannot achieve any profit, return 0.",
      ],
    },
    examples: [
      {
        input: "prices = [7,1,5,3,6,4]",
        output: "5",
        explanation: "Buy on day 2 (price = 1) and sell on day 5 (price = 6), profit = 6 - 1 = 5.",
      },
      {
        input: "prices = [7,6,4,3,1]",
        output: "0",
        explanation: "No profitable transaction is possible.",
      },
    ],
    constraints: ["1 <= prices.length <= 10^5", "0 <= prices[i] <= 10^4"],
    functionName: "maxProfit",
    paramTypes: ["int[]"],
    returnType: "int",
    comparisonStrategy: "number",
    timeLimitMs: 3000,
    memoryLimitKb: 131072,
    starterCode: {
      javascript: `/**
 * @param {number[]} prices
 * @return {number}
 */
function maxProfit(prices) {
  // Write your solution here
  return 0;
}`,
      python: `def maxProfit(prices):
    # Write your solution here
    return 0`,
      java: `class Solution {
    public static int maxProfit(int[] prices) {
        // Write your solution here
        return 0;
    }
}`,
    },
    testCases: [
      {
        input: [[7, 1, 5, 3, 6, 4]],
        expected: 5,
        displayInput: "prices = [7,1,5,3,6,4]",
        displayOutput: "5",
        isPublic: true,
      },
      {
        input: [[7, 6, 4, 3, 1]],
        expected: 0,
        displayInput: "prices = [7,6,4,3,1]",
        displayOutput: "0",
        isPublic: true,
      },
      {
        input: [[1, 2]],
        expected: 1,
        displayInput: "prices = [1,2]",
        displayOutput: "1",
        isPublic: false,
      },
      {
        input: [[2, 4, 1]],
        expected: 2,
        displayInput: "prices = [2,4,1]",
        displayOutput: "2",
        isPublic: false,
      },
      {
        input: [[3]],
        expected: 0,
        displayInput: "prices = [3]",
        displayOutput: "0",
        isPublic: false,
      },
    ],
  },

  "longest-substring-without-repeating-characters": {
    id: "longest-substring-without-repeating-characters",
    title: "Longest Substring Without Repeating Characters",
    difficulty: "medium",
    categories: ["String", "Sliding Window", "Hash Table"],
    category: "String • Sliding Window",
    description: {
      text: "Given a string s, find the length of the longest substring without duplicate characters.",
      notes: ["A substring is a contiguous non-empty sequence of characters within a string."],
    },
    examples: [
      {
        input: 's = "abcabcbb"',
        output: "3",
        explanation: 'The answer is "abc", with the length of 3.',
      },
      {
        input: 's = "bbbbb"',
        output: "1",
        explanation: 'The answer is "b", with the length of 1.',
      },
      {
        input: 's = "pwwkew"',
        output: "3",
        explanation: 'The answer is "wke", with the length of 3.',
      },
    ],
    constraints: [
      "0 <= s.length <= 5 * 10^4",
      "s consists of English letters, digits, symbols and spaces",
    ],
    functionName: "lengthOfLongestSubstring",
    paramTypes: ["string"],
    returnType: "int",
    comparisonStrategy: "number",
    timeLimitMs: 3000,
    memoryLimitKb: 131072,
    starterCode: {
      javascript: `/**
 * @param {string} s
 * @return {number}
 */
function lengthOfLongestSubstring(s) {
  // Write your solution here
  return 0;
}`,
      python: `def lengthOfLongestSubstring(s):
    # Write your solution here
    return 0`,
      java: `import java.util.*;

class Solution {
    public static int lengthOfLongestSubstring(String s) {
        // Write your solution here
        return 0;
    }
}`,
    },
    testCases: [
      {
        input: ["abcabcbb"],
        expected: 3,
        displayInput: 's = "abcabcbb"',
        displayOutput: "3",
        isPublic: true,
        explanation: 'The longest unique substring is "abc".',
      },
      {
        input: ["bbbbb"],
        expected: 1,
        displayInput: 's = "bbbbb"',
        displayOutput: "1",
        isPublic: true,
      },
      {
        input: ["pwwkew"],
        expected: 3,
        displayInput: 's = "pwwkew"',
        displayOutput: "3",
        isPublic: true,
      },
      {
        input: [""],
        expected: 0,
        displayInput: 's = ""',
        displayOutput: "0",
        isPublic: false,
      },
      {
        input: ["dvdf"],
        expected: 3,
        displayInput: 's = "dvdf"',
        displayOutput: "3",
        isPublic: false,
      },
      {
        input: ["anviaj"],
        expected: 5,
        displayInput: 's = "anviaj"',
        displayOutput: "5",
        isPublic: false,
      },
      {
        input: ["tmmzuxt"],
        expected: 5,
        displayInput: 's = "tmmzuxt"',
        displayOutput: "5",
        isPublic: false,
      },
    ],
  },

  "trapping-rain-water": {
    id: "trapping-rain-water",
    title: "Trapping Rain Water",
    difficulty: "hard",
    categories: ["Array", "Two Pointers", "Dynamic Programming"],
    category: "Array • Two Pointers",
    description: {
      text: "Given n non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.",
      notes: ["Aim for an O(n) time solution using two pointers or prefix/suffix maxima."],
    },
    examples: [
      {
        input: "height = [0,1,0,2,1,0,1,3,2,1,2,1]",
        output: "6",
        explanation: "6 units of rain water are trapped between the elevation bars.",
      },
      {
        input: "height = [4,2,0,3,2,5]",
        output: "9",
      },
    ],
    constraints: ["n == height.length", "1 <= n <= 2 * 10^4", "0 <= height[i] <= 10^5"],
    functionName: "trap",
    paramTypes: ["int[]"],
    returnType: "int",
    comparisonStrategy: "number",
    timeLimitMs: 3000,
    memoryLimitKb: 131072,
    starterCode: {
      javascript: `/**
 * @param {number[]} height
 * @return {number}
 */
function trap(height) {
  // Write your solution here
  return 0;
}`,
      python: `def trap(height):
    # Write your solution here
    return 0`,
      java: `class Solution {
    public static int trap(int[] height) {
        // Write your solution here
        return 0;
    }
}`,
    },
    testCases: [
      {
        input: [[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]],
        expected: 6,
        displayInput: "height = [0,1,0,2,1,0,1,3,2,1,2,1]",
        displayOutput: "6",
        isPublic: true,
      },
      {
        input: [[4, 2, 0, 3, 2, 5]],
        expected: 9,
        displayInput: "height = [4,2,0,3,2,5]",
        displayOutput: "9",
        isPublic: true,
      },
      {
        input: [[2, 0, 2]],
        expected: 2,
        displayInput: "height = [2,0,2]",
        displayOutput: "2",
        isPublic: false,
      },
      {
        input: [[3, 0, 0, 2, 0, 4]],
        expected: 10,
        displayInput: "height = [3,0,0,2,0,4]",
        displayOutput: "10",
        isPublic: false,
      },
      {
        input: [[1, 2, 3, 4, 5]],
        expected: 0,
        displayInput: "height = [1,2,3,4,5]",
        displayOutput: "0",
        isPublic: false,
      },
      {
        input: [[5, 4, 3, 2, 1]],
        expected: 0,
        displayInput: "height = [5,4,3,2,1]",
        displayOutput: "0",
        isPublic: false,
      },
      {
        input: [[0]],
        expected: 0,
        displayInput: "height = [0]",
        displayOutput: "0",
        isPublic: false,
      },
    ],
  },
};

/**
 * Resolve a problem either by canonical id or by title (case-insensitive).
 * @param {string} identifier
 * @returns {ProblemDefinition | null}
 */
export function findProblem(identifier) {
  if (!identifier || typeof identifier !== "string") return null;
  const trimmed = identifier.trim();
  if (PROBLEMS[trimmed]) return PROBLEMS[trimmed];
  const lower = trimmed.toLowerCase();
  return (
    Object.values(PROBLEMS).find(
      (p) => p.id.toLowerCase() === lower || p.title.toLowerCase() === lower
    ) || null
  );
}

/**
 * Strip private test cases before sending problem data to the client.
 * @param {ProblemDefinition} problem
 */
export function toPublicProblem(problem) {
  const publicTestCases = problem.testCases
    .filter((tc) => tc.isPublic)
    .map((tc, index) => ({
      index,
      input: tc.input,
      displayInput: tc.displayInput,
      displayOutput: tc.displayOutput,
      explanation: tc.explanation || "",
    }));

  return {
    id: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    categories: problem.categories,
    category: problem.category,
    description: problem.description,
    examples: problem.examples,
    constraints: problem.constraints,
    functionName: problem.functionName,
    paramTypes: problem.paramTypes,
    returnType: problem.returnType,
    comparisonStrategy: problem.comparisonStrategy,
    timeLimitMs: problem.timeLimitMs,
    memoryLimitKb: problem.memoryLimitKb,
    starterCode: problem.starterCode,
    publicTestCases,
    totalTestCases: problem.testCases.length,
    privateTestCaseCount: problem.testCases.filter((tc) => !tc.isPublic).length,
  };
}

export function listPublicProblems() {
  return Object.values(PROBLEMS).map(toPublicProblem);
}
