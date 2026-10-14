#!/usr/bin/env python3
"""
inspect_source.py
Inspect the source textbook PDF and generate reports/page-inventory.json
accounting for all 174 PDF pages.
"""

import os
import sys
import json
import pypdf

def build_inventory(pdf_path, output_json_path):
    reader = pypdf.PdfReader(pdf_path)
    total_pages = len(reader.pages)
    print(f"Total PDF pages: {total_pages}")
    assert total_pages == 174, f"Expected 174 pages, found {total_pages}"

    # Define lesson structure and page assignments
    # Front matter: pages 1 to 3 (TOC)
    # Lessons 1 to 15: pages 4 to 173 (printed 1 to 170)
    # Appendix: page 174 (printed 171)

    lesson_defs = [
        {
            "lesson_number": 1,
            "title_zh": "你好",
            "title_en": "Hello",
            "pdf_start": 4, "pdf_end": 11,
            "printed_start": 1, "printed_end": 8,
            "section_outline": [
                {"pdf_page": 4, "printed_page": 1, "part": "Part 1: Phonetics", "title": "语音练习 Phonetic Exercises"},
                {"pdf_page": 5, "printed_page": 2, "part": "Part 1: Phonetics", "title": "唱读四声 / 语音知识 (音节)"},
                {"pdf_page": 6, "printed_page": 3, "part": "Part 1: Phonetics", "title": "声母和韵母 / 声调"},
                {"pdf_page": 7, "printed_page": 4, "part": "Part 2: Texts", "title": "课文一 (Text 1) & 课文二 (Text 2)"},
                {"pdf_page": 8, "printed_page": 5, "part": "Part 2: Texts", "title": "课文三 (Text 3) & 综合注释 (Comprehensive Notes)"},
                {"pdf_page": 9, "printed_page": 6, "part": "Part 2: Texts", "title": "补充词语 & 课堂活动 & 综合练习 (Comprehensive Exercises)"},
                {"pdf_page": 10, "printed_page": 7, "part": "Part 3: Writing Chinese Characters", "title": "汉字知识 (基本笔画 1)"},
                {"pdf_page": 11, "printed_page": 8, "part": "Part 3: Writing Chinese Characters", "title": "基本笔顺 (1) & 写汉字 & 课堂用语 (Classroom Expressions)"}
            ]
        },
        {
            "lesson_number": 2,
            "title_zh": "你是哪国人",
            "title_en": "Which Country Are You from",
            "pdf_start": 12, "pdf_end": 20,
            "printed_start": 9, "printed_end": 17,
            "section_outline": [
                {"pdf_page": 12, "printed_page": 9, "part": "Part 1: Phonetics", "title": "语音练习 Phonetic Exercises"},
                {"pdf_page": 13, "printed_page": 10, "part": "Part 1: Phonetics", "title": "辨调 / 语音知识 (声母和韵母 2)"},
                {"pdf_page": 14, "printed_page": 11, "part": "Part 1: Phonetics / Part 2: Texts", "title": "轻声 (Neutral tone) & 课文一 (Text 1) & 课文二 (Text 2 生词)"},
                {"pdf_page": 15, "printed_page": 12, "part": "Part 2: Texts", "title": "课文二 (Text 2) & 课文三 (Text 3 生词)"},
                {"pdf_page": 16, "printed_page": 13, "part": "Part 2: Texts", "title": "课文三 (Text 3) & 综合注释 & 补充词语"},
                {"pdf_page": 17, "printed_page": 14, "part": "Part 2: Texts", "title": "课堂活动 & 综合练习"},
                {"pdf_page": 18, "printed_page": 15, "part": "Part 2: Texts", "title": "综合练习 (对话 / 实际问答)"},
                {"pdf_page": 19, "printed_page": 16, "part": "Part 3: Writing Chinese Characters", "title": "汉字知识 (基本笔画 2 / 笔顺 2) & 写汉字"},
                {"pdf_page": 20, "printed_page": 17, "part": "Part 3: Writing Chinese Characters", "title": "课堂用语 (Classroom Expressions)"}
            ]
        },
        {
            "lesson_number": 3,
            "title_zh": "你叫什么名字",
            "title_en": "What's Your Name",
            "pdf_start": 21, "pdf_end": 29,
            "printed_start": 18, "printed_end": 26,
            "section_outline": [
                {"pdf_page": 21, "printed_page": 18, "part": "Part 1: Phonetics", "title": "语音练习 Phonetic Exercises"},
                {"pdf_page": 22, "printed_page": 19, "part": "Part 1: Phonetics / Part 2: Texts", "title": "语音练习 & 语音知识 & 课文一 (Text 1 生词)"},
                {"pdf_page": 23, "printed_page": 20, "part": "Part 2: Texts", "title": "课文一 (Text 1) & 课文二 (Text 2 生词)"},
                {"pdf_page": 24, "printed_page": 21, "part": "Part 2: Texts", "title": "课文二 (Text 2) & 课文三 (Text 3)"},
                {"pdf_page": 25, "printed_page": 22, "part": "Part 2: Texts", "title": "综合注释 & 补充词语 & 课堂活动"},
                {"pdf_page": 26, "printed_page": 23, "part": "Part 2: Texts", "title": "课堂活动 & 综合练习"},
                {"pdf_page": 27, "printed_page": 24, "part": "Part 2: Texts", "title": "综合练习 (对话 / 数字游戏)"},
                {"pdf_page": 28, "printed_page": 25, "part": "Part 3: Writing Chinese Characters", "title": "汉字知识 (基本笔画 3 / 笔顺 3) & 写汉字"},
                {"pdf_page": 29, "printed_page": 26, "part": "Part 3: Writing Chinese Characters", "title": "课堂用语 (Classroom Expressions)"}
            ]
        },
        {
            "lesson_number": 4,
            "title_zh": "你学习法语吗",
            "title_en": "Do You Study French",
            "pdf_start": 30, "pdf_end": 41,
            "printed_start": 27, "printed_end": 38,
            "section_outline": [
                {"pdf_page": 30, "printed_page": 27, "part": "Part 1: Phonetics", "title": "语音练习 & 语音知识 (拼写规则 1)"},
                {"pdf_page": 31, "printed_page": 28, "part": "Part 1: Phonetics / Part 2: Texts", "title": "语音知识 (三声变调 / 不的变调) & 课文一 (Text 1 生词)"},
                {"pdf_page": 32, "printed_page": 29, "part": "Part 2: Texts", "title": "课文一 (Text 1) & 课文二 (Text 2 生词)"},
                {"pdf_page": 33, "printed_page": 30, "part": "Part 2: Texts", "title": "课文二 (Text 2)"},
                {"pdf_page": 34, "printed_page": 31, "part": "Part 2: Texts", "title": "课文三 (Text 3) & 综合注释 (动词谓语句)"},
                {"pdf_page": 35, "printed_page": 32, "part": "Part 2: Texts", "title": "综合注释 (副词在动词前 / 一般疑问句吗) & 补充词语"},
                {"pdf_page": 36, "printed_page": 33, "part": "Part 2: Texts", "title": "课堂活动 (问答练习)"},
                {"pdf_page": 37, "printed_page": 34, "part": "Part 2: Texts", "title": "综合练习 (填表 / 选词填空)"},
                {"pdf_page": 38, "printed_page": 35, "part": "Part 2: Texts", "title": "综合练习 (改否定句 / 也 / 吗提问)"},
                {"pdf_page": 39, "printed_page": 36, "part": "Part 2: Texts", "title": "综合练习 (完成对话 / 对话练习)"},
                {"pdf_page": 40, "printed_page": 37, "part": "Part 2: Texts / Part 3: Writing Chinese Characters", "title": "综合练习 (查词典) & 汉字知识 (基本笔画 4)"},
                {"pdf_page": 41, "printed_page": 38, "part": "Part 3: Writing Chinese Characters", "title": "基本笔顺 (4) & 写汉字 & 课堂用语 (Classroom Expressions)"}
            ]
        },
        {
            "lesson_number": 5,
            "title_zh": "你家有几口人",
            "title_en": "How Many People Are There in Your Family",
            "pdf_start": 42, "pdf_end": 52,
            "printed_start": 39, "printed_end": 49,
            "section_outline": [
                {"pdf_page": 42, "printed_page": 39, "part": "Part 1: Phonetics", "title": "语音练习 & 语音知识 (拼写规则 2)"},
                {"pdf_page": 43, "printed_page": 40, "part": "Part 1: Phonetics / Part 2: Texts", "title": "拼写规则 (2) & 课文一 (Text 1 生词)"},
                {"pdf_page": 44, "printed_page": 41, "part": "Part 2: Texts", "title": "课文一 (Text 1) & 课文二 (Text 2 生词)"},
                {"pdf_page": 45, "printed_page": 42, "part": "Part 2: Texts", "title": "课文二 (Text 2) & 课文三 (Text 3 生词与课文开头)"},
                {"pdf_page": 46, "printed_page": 43, "part": "Part 2: Texts", "title": "课文三 (Text 3) & 综合注释 (口量词 / 几和多少)"},
                {"pdf_page": 47, "printed_page": 44, "part": "Part 2: Texts", "title": "综合注释 (量词 / 数字 1-100 / 二和两)"},
                {"pdf_page": 48, "printed_page": 45, "part": "Part 2: Texts", "title": "二和两例句 & 补充词语 & 课堂活动 (练习说数字 / 问家庭情况)"},
                {"pdf_page": 49, "printed_page": 46, "part": "Part 2: Texts", "title": "课堂活动 (看图回答问题) & 综合练习 (读出数字)"},
                {"pdf_page": 50, "printed_page": 47, "part": "Part 2: Texts", "title": "综合练习 (选词填空 / 几和多少提问 / 完成对话)"},
                {"pdf_page": 51, "printed_page": 48, "part": "Part 2: Texts / Part 3: Writing Chinese Characters", "title": "综合练习 & 汉字知识 (基本笔画 5)"},
                {"pdf_page": 52, "printed_page": 49, "part": "Part 3: Writing Chinese Characters", "title": "汉字结构 (1) & 写汉字 & 课堂用语"}
            ]
        },
        {
            "lesson_number": 6,
            "title_zh": "香蕉多少钱一斤",
            "title_en": "How Much Is Half a Kilogram of Bananas",
            "pdf_start": 53, "pdf_end": 64,
            "printed_start": 50, "printed_end": 61,
            "section_outline": [
                {"pdf_page": 53, "printed_page": 50, "part": "Part 1: Phonetics", "title": "语音练习 & 语音知识 (拼写规则 3)"},
                {"pdf_page": 54, "printed_page": 51, "part": "Part 1: Phonetics / Part 2: Texts", "title": "一的变调 & 课文一 (Text 1 生词)"},
                {"pdf_page": 55, "printed_page": 52, "part": "Part 2: Texts", "title": "课文一 (Text 1) & 课文二 (Text 2 生词)"},
                {"pdf_page": 56, "printed_page": 53, "part": "Part 2: Texts", "title": "课文二 (Text 2) & 课文三 (Text 3 生词)"},
                {"pdf_page": 57, "printed_page": 54, "part": "Part 2: Texts", "title": "课文三 (Text 3) & 综合注释 (想)"},
                {"pdf_page": 58, "printed_page": 55, "part": "Part 2: Texts", "title": "综合注释 (想 / 100以上数字 / 人民币表示法)"},
                {"pdf_page": 59, "printed_page": 56, "part": "Part 2: Texts", "title": "综合注释 (人民币读法 / 香蕉多少钱一斤问法)"},
                {"pdf_page": 60, "printed_page": 57, "part": "Part 2: Texts", "title": "补充词语 & 常用搭配量词 & 课堂活动 (问答练习)"},
                {"pdf_page": 61, "printed_page": 58, "part": "Part 2: Texts", "title": "课堂活动 (看图说价格) & 综合练习 (读数字 / 读钱数 / 实际问答)"},
                {"pdf_page": 62, "printed_page": 59, "part": "Part 2: Texts", "title": "综合练习 (完成对话 / 整理成句子)"},
                {"pdf_page": 63, "printed_page": 60, "part": "Part 2: Texts / Part 3: Writing Chinese Characters", "title": "综合练习 (调查价格) & 汉字知识 (基本笔画 6)"},
                {"pdf_page": 64, "printed_page": 61, "part": "Part 3: Writing Chinese Characters", "title": "汉字结构 (2) & 写汉字 & 课堂用语"}
            ]
        },
        {
            "lesson_number": 7,
            "title_zh": "中国银行在哪儿",
            "title_en": "Where Is the Bank of China",
            "pdf_start": 65, "pdf_end": 77,
            "printed_start": 62, "printed_end": 74,
            "section_outline": [
                {"pdf_page": 65, "printed_page": 62, "part": "Part 1: Phonetics", "title": "语音练习 Phonetic Exercises"},
                {"pdf_page": 66, "printed_page": 63, "part": "Part 1: Phonetics / Part 2: Texts", "title": "拼写规则 (4) & 儿化 & 课文一 (Text 1 生词)"},
                {"pdf_page": 67, "printed_page": 64, "part": "Part 2: Texts", "title": "课文一 (Text 1) & 地图插图 & 问题"},
                {"pdf_page": 68, "printed_page": 65, "part": "Part 2: Texts", "title": "课文一 (末尾) & 课文二 (Text 2 生词与课文开头)"},
                {"pdf_page": 69, "printed_page": 66, "part": "Part 2: Texts", "title": "课文二 & 课文三 (Text 3 生词与课文开头)"},
                {"pdf_page": 70, "printed_page": 67, "part": "Part 2: Texts", "title": "课文三 & 综合注释 (存在句 1)"},
                {"pdf_page": 71, "printed_page": 68, "part": "Part 2: Texts", "title": "综合注释 (方位词 / 还 / 你去哪儿)"},
                {"pdf_page": 72, "printed_page": 69, "part": "Part 2: Texts", "title": "综合注释 (吧) & 补充词语 & 课堂活动"},
                {"pdf_page": 73, "printed_page": 70, "part": "Part 2: Texts", "title": "课堂活动 (看图问答) & 综合练习 (熟读词语)"},
                {"pdf_page": 74, "printed_page": 71, "part": "Part 2: Texts", "title": "综合练习 (看图说一说 / 看图完成句子)"},
                {"pdf_page": 75, "printed_page": 72, "part": "Part 2: Texts", "title": "综合练习 (完成对话 / 一起造句)"},
                {"pdf_page": 76, "printed_page": 73, "part": "Part 2: Texts / Part 3: Writing Chinese Characters", "title": "综合练习 (画方位图 / 填汉字) & 汉字知识 (基本笔画 7)"},
                {"pdf_page": 77, "printed_page": 74, "part": "Part 3: Writing Chinese Characters", "title": "汉字结构 (3) & 写汉字 & 课堂用语"}
            ]
        },
        {
            "lesson_number": 8,
            "title_zh": "今天几号",
            "title_en": "What's the Date Today",
            "pdf_start": 78, "pdf_end": 90,
            "printed_start": 75, "printed_end": 87,
            "section_outline": [
                {"pdf_page": 78, "printed_page": 75, "part": "Part 1: Phonetics", "title": "语音练习 & 隔音符号 (Syllable-dividing mark)"},
                {"pdf_page": 79, "printed_page": 76, "part": "Part 2: Texts", "title": "课文一 (Text 1 生词)"},
                {"pdf_page": 80, "printed_page": 77, "part": "Part 2: Texts", "title": "课文一 (Text 1) & 课文二 (Text 2)"},
                {"pdf_page": 81, "printed_page": 78, "part": "Part 2: Texts", "title": "课文二 & 课文三 (Text 3 生词)"},
                {"pdf_page": 82, "printed_page": 79, "part": "Part 2: Texts", "title": "课文三 (Text 3) & 综合注释 (名词谓语句)"},
                {"pdf_page": 83, "printed_page": 80, "part": "Part 2: Texts", "title": "综合注释 (名词谓语句否定 / 汉语日期表示法)"},
                {"pdf_page": 84, "printed_page": 81, "part": "Part 2: Texts", "title": "综合注释 (星期问答 / 对吗 / 怎么样 / 定语的)"},
                {"pdf_page": 85, "printed_page": 82, "part": "Part 2: Texts", "title": "综合注释 (定语表格) & 补充词语 & 课堂活动"},
                {"pdf_page": 86, "printed_page": 83, "part": "Part 2: Texts", "title": "课堂活动 (问物品归属) & 综合练习 (熟读词语 / 填量词)"},
                {"pdf_page": 87, "printed_page": 84, "part": "Part 2: Texts", "title": "综合练习 (说出日期 / 看图说话)"},
                {"pdf_page": 88, "printed_page": 85, "part": "Part 2: Texts", "title": "综合练习 (完成对话 / 整理成句子)"},
                {"pdf_page": 89, "printed_page": 86, "part": "Part 2: Texts / Part 3: Writing Chinese Characters", "title": "综合练习 (改成疑问句) & 汉字知识 (基本笔画 8)"},
                {"pdf_page": 90, "printed_page": 87, "part": "Part 3: Writing Chinese Characters", "title": "汉字结构 (4) & 写汉字 & 课堂用语"}
            ]
        },
        {
            "lesson_number": 9,
            "title_zh": "你今天有什么安排",
            "title_en": "What's Your Plan for Today",
            "pdf_start": 91, "pdf_end": 103,
            "printed_start": 88, "printed_end": 100,
            "section_outline": [
                {"pdf_page": 91, "printed_page": 88, "part": "Part 1: Phonetics", "title": "语音练习 & 声调的标写 (Rules of tone marking)"},
                {"pdf_page": 92, "printed_page": 89, "part": "Part 2: Texts", "title": "课文一 (Text 1 生词)"},
                {"pdf_page": 93, "printed_page": 90, "part": "Part 2: Texts", "title": "课文一 (Text 1) & 课文二 (Text 2 生词)"},
                {"pdf_page": 94, "printed_page": 91, "part": "Part 2: Texts", "title": "课文二 (Text 2) & 课文三 (Text 3 生词)"},
                {"pdf_page": 95, "printed_page": 92, "part": "Part 2: Texts", "title": "课文三 (Text 3)"},
                {"pdf_page": 96, "printed_page": 93, "part": "Part 2: Texts", "title": "综合注释 (先……然后…… / 来去连动 / 时间状语)"},
                {"pdf_page": 97, "printed_page": 94, "part": "Part 2: Texts", "title": "综合注释 (时间称说法 / 几点问法) & 补充词语"},
                {"pdf_page": 98, "printed_page": 95, "part": "Part 2: Texts", "title": "课堂活动 (说一天的活动表格)"},
                {"pdf_page": 99, "printed_page": 96, "part": "Part 2: Texts", "title": "综合练习 (读时间 / 排顺序 / 选词填空 / 完成对话)"},
                {"pdf_page": 100, "printed_page": 97, "part": "Part 2: Texts", "title": "综合练习 (完成对话 / 先然后造句)"},
                {"pdf_page": 101, "printed_page": 98, "part": "Part 2: Texts", "title": "综合练习 (整理成句 / 周末安排表)"},
                {"pdf_page": 102, "printed_page": 99, "part": "Part 3: Writing Chinese Characters", "title": "汉字偏旁 (1) & 汉字组合 (1) & 写汉字"},
                {"pdf_page": 103, "printed_page": 100, "part": "Part 3: Writing Chinese Characters", "title": "日常用语 (Daily Expressions)"}
            ]
        },
        {
            "lesson_number": 10,
            "title_zh": "这个星期天你忙不忙",
            "title_en": "Are You Busy This Sunday",
            "pdf_start": 104, "pdf_end": 115,
            "printed_start": 101, "printed_end": 112,
            "section_outline": [
                {"pdf_page": 104, "printed_page": 101, "part": "Part 1: Phonetics", "title": "语音练习 & 课文一 (Text 1 生词)"},
                {"pdf_page": 105, "printed_page": 102, "part": "Part 2: Texts", "title": "课文一 (生词续 & 课文)"},
                {"pdf_page": 106, "printed_page": 103, "part": "Part 2: Texts", "title": "课文二 (Text 2 生词 & 课文)"},
                {"pdf_page": 107, "printed_page": 104, "part": "Part 2: Texts", "title": "课文三 (Text 3 生词 & 课文开头)"},
                {"pdf_page": 108, "printed_page": 105, "part": "Part 2: Texts", "title": "课文三 (课文结尾) & 综合注释 (形容词谓语句 / 正反疑问句 1)"},
                {"pdf_page": 109, "printed_page": 106, "part": "Part 2: Texts", "title": "综合注释 (正反疑问句 2 / 一下 / 一点儿) & 补充词语"},
                {"pdf_page": 110, "printed_page": 107, "part": "Part 2: Texts", "title": "课堂活动 (小组问答练习)"},
                {"pdf_page": 111, "printed_page": 108, "part": "Part 2: Texts", "title": "综合练习 (熟读词语 / 看图说话 / 说一说)"},
                {"pdf_page": 112, "printed_page": 109, "part": "Part 2: Texts", "title": "综合练习 (正反疑问句改写 / V一下完成句子)"},
                {"pdf_page": 113, "printed_page": 110, "part": "Part 2: Texts", "title": "综合练习 (一点儿造句 / 整理成句子)"},
                {"pdf_page": 114, "printed_page": 111, "part": "Part 2: Texts / Part 3: Writing Chinese Characters", "title": "综合练习 (游戏) & 汉字偏旁 (2) & 汉字组合 (2)"},
                {"pdf_page": 115, "printed_page": 112, "part": "Part 3: Writing Chinese Characters", "title": "写汉字 & 日常用语 (Daily Expressions)"}
            ]
        },
        {
            "lesson_number": 11,
            "title_zh": "我在学校食堂吃饭",
            "title_en": "I Eat at the School Canteen",
            "pdf_start": 116, "pdf_end": 126,
            "printed_start": 113, "printed_end": 123,
            "section_outline": [
                {"pdf_page": 116, "printed_page": 113, "part": "Part 1: Texts", "title": "课文一 (Text 1 生词)"},
                {"pdf_page": 117, "printed_page": 114, "part": "Part 1: Texts", "title": "课文一 (课文) & 课文二 (Text 2 生词与背景)"},
                {"pdf_page": 118, "printed_page": 115, "part": "Part 1: Texts", "title": "课文二 (课文) & 课文三 (Text 3 生词)"},
                {"pdf_page": 119, "printed_page": 116, "part": "Part 1: Texts", "title": "课文三 (生词续 & 课文)"},
                {"pdf_page": 120, "printed_page": 117, "part": "Part 1: Texts", "title": "综合注释 (在+地方 / 从……到…… / 时间和地点状语)"},
                {"pdf_page": 121, "printed_page": 118, "part": "Part 1: Texts", "title": "综合注释 (电话/房间号码读法 / 不用谢) & 补充词语"},
                {"pdf_page": 122, "printed_page": 119, "part": "Part 1: Texts", "title": "课堂活动 (汉语滚雪球) & 综合练习 (听读辨调)"},
                {"pdf_page": 123, "printed_page": 120, "part": "Part 1: Texts", "title": "综合练习 (熟读词语 / 填词 / 选词填空)"},
                {"pdf_page": 124, "printed_page": 121, "part": "Part 1: Texts", "title": "综合练习 (从到造句 / ……的时候完成句子)"},
                {"pdf_page": 125, "printed_page": 122, "part": "Part 1: Texts / Part 2: Writing Chinese Characters", "title": "综合练习 (问答 / 仿写) & 汉字偏旁 (3)"},
                {"pdf_page": 126, "printed_page": 123, "part": "Part 2: Writing Chinese Characters", "title": "汉字组合 (3) & 写汉字 & 日常用语"}
            ]
        },
        {
            "lesson_number": 12,
            "title_zh": "你要茶还是咖啡",
            "title_en": "What Would You Like, Tea or Coffee",
            "pdf_start": 127, "pdf_end": 137,
            "printed_start": 124, "printed_end": 134,
            "section_outline": [
                {"pdf_page": 127, "printed_page": 124, "part": "Part 1: Texts", "title": "课文一 (Text 1 生词)"},
                {"pdf_page": 128, "printed_page": 125, "part": "Part 1: Texts", "title": "课文一 (课文) & 课文二 (Text 2 生词)"},
                {"pdf_page": 129, "printed_page": 126, "part": "Part 1: Texts", "title": "课文二 (课文) & 课文三 (Text 3 生词)"},
                {"pdf_page": 130, "printed_page": 127, "part": "Part 1: Texts", "title": "课文三 (课文) & 综合注释 (对介词)"},
                {"pdf_page": 131, "printed_page": 128, "part": "Part 1: Texts", "title": "综合注释 (呢 2 / 还是) & 补充词语"},
                {"pdf_page": 132, "printed_page": 129, "part": "Part 1: Texts", "title": "课堂活动 (还是问答 / 爱好) & 综合练习 (听读辨调)"},
                {"pdf_page": 133, "printed_page": 130, "part": "Part 1: Texts", "title": "综合练习 (熟读词语 / 选词填空)"},
                {"pdf_page": 134, "printed_page": 131, "part": "Part 1: Texts", "title": "综合练习 (选量词 / 实际问答 / 看图猜爱好)"},
                {"pdf_page": 135, "printed_page": 132, "part": "Part 1: Texts / Part 2: Writing Chinese Characters", "title": "综合练习 (看图猜爱好续 / 爱好短文) & 汉字偏旁 (4)"},
                {"pdf_page": 136, "printed_page": 133, "part": "Part 2: Writing Chinese Characters", "title": "汉字组合 (4) & 写汉字"},
                {"pdf_page": 137, "printed_page": 134, "part": "Part 2: Writing Chinese Characters", "title": "日常用语 (Daily Expressions)"}
            ]
        },
        {
            "lesson_number": 13,
            "title_zh": "我已经搬家了",
            "title_en": "I Have Moved to a New Place",
            "pdf_start": 138, "pdf_end": 148,
            "printed_start": 135, "printed_end": 145,
            "section_outline": [
                {"pdf_page": 138, "printed_page": 135, "part": "Part 1: Texts", "title": "课文一 (Text 1 生词)"},
                {"pdf_page": 139, "printed_page": 136, "part": "Part 1: Texts", "title": "课文一 (课文) & 课文二 (Text 2 生词)"},
                {"pdf_page": 140, "printed_page": 137, "part": "Part 1: Texts", "title": "课文二 (课文) & 课文三 (Text 3 生词)"},
                {"pdf_page": 141, "printed_page": 138, "part": "Part 1: Texts", "title": "课文三 (生词续 & 课文) & 综合注释 (又)"},
                {"pdf_page": 142, "printed_page": 139, "part": "Part 1: Texts", "title": "综合注释 (了 1 变化与实现 / 怎么样 2)"},
                {"pdf_page": 143, "printed_page": 140, "part": "Part 1: Texts", "title": "综合注释 (怎么 1 原因) & 补充词语 & 课堂活动 (替换练习)"},
                {"pdf_page": 144, "printed_page": 141, "part": "Part 1: Texts", "title": "课堂活动 (卡片问答) & 综合练习 (听读辨调 / 熟读词语 / 选词填空)"},
                {"pdf_page": 145, "printed_page": 142, "part": "Part 1: Texts", "title": "综合练习 (选词填空续 / 改成疑问句和否定句)"},
                {"pdf_page": 146, "printed_page": 143, "part": "Part 1: Texts", "title": "综合练习 (完成对话 / 师生问答 / 仿写开头)"},
                {"pdf_page": 147, "printed_page": 144, "part": "Part 1: Texts / Part 2: Writing Chinese Characters", "title": "综合练习 (仿写横线) & 汉字偏旁 (5) & 汉字组合 (5)"},
                {"pdf_page": 148, "printed_page": 145, "part": "Part 2: Writing Chinese Characters", "title": "写汉字 & 日常用语 (Daily Expressions)"}
            ]
        },
        {
            "lesson_number": 14,
            "title_zh": "我买了一件毛衣",
            "title_en": "I Bought a Sweater",
            "pdf_start": 149, "pdf_end": 160,
            "printed_start": 146, "printed_end": 157,
            "section_outline": [
                {"pdf_page": 149, "printed_page": 146, "part": "Part 1: Texts", "title": "课文一 (Text 1 生词)"},
                {"pdf_page": 150, "printed_page": 147, "part": "Part 1: Texts", "title": "课文一 (课文) & 课文二 (Text 2 生词)"},
                {"pdf_page": 151, "printed_page": 148, "part": "Part 1: Texts", "title": "课文二 (课文) & 课文三 (Text 3 生词)"},
                {"pdf_page": 152, "printed_page": 149, "part": "Part 1: Texts", "title": "课文三 (课文) & 综合注释 (动态助词了 2)"},
                {"pdf_page": 153, "printed_page": 150, "part": "Part 1: Texts", "title": "综合注释 (了 2 表格 / 一……就…… / 就强调早快)"},
                {"pdf_page": 154, "printed_page": 151, "part": "Part 1: Texts", "title": "综合注释 (这么 / 还 2) & 补充词语 & 课堂活动"},
                {"pdf_page": 155, "printed_page": 152, "part": "Part 1: Texts", "title": "课堂活动 (问昨天做了什么) & 综合练习 (听读辨调)"},
                {"pdf_page": 156, "printed_page": 153, "part": "Part 1: Texts", "title": "综合练习 (熟读词语 / 课文内容填空 / 改写疑问否定句)"},
                {"pdf_page": 157, "printed_page": 154, "part": "Part 1: Texts", "title": "综合练习 (一……就……完成句子 / 完成对话)"},
                {"pdf_page": 158, "printed_page": 155, "part": "Part 1: Texts", "title": "综合练习 (完成对话续 / 回答问题)"},
                {"pdf_page": 159, "printed_page": 156, "part": "Part 1: Texts / Part 2: Writing Chinese Characters", "title": "综合练习 (短文仿写) & 汉字偏旁 (6) & 汉字组合 (6)"},
                {"pdf_page": 160, "printed_page": 157, "part": "Part 2: Writing Chinese Characters", "title": "写汉字 & 日常用语 (Daily Expressions)"}
            ]
        },
        {
            "lesson_number": 15,
            "title_zh": "大学生可以打工吗",
            "title_en": "Can College Students Have Part-time Jobs",
            "pdf_start": 161, "pdf_end": 173,
            "printed_start": 158, "printed_end": 170,
            "section_outline": [
                {"pdf_page": 161, "printed_page": 158, "part": "Part 1: Texts", "title": "课文一 (Text 1 生词 & 课文开头)"},
                {"pdf_page": 162, "printed_page": 159, "part": "Part 1: Texts", "title": "课文一 (课文结尾) & 课文二 (Text 2 生词 & 课文开头)"},
                {"pdf_page": 163, "printed_page": 160, "part": "Part 1: Texts", "title": "课文二 (课文结尾) & 课文三 (Text 3 生词)"},
                {"pdf_page": 164, "printed_page": 161, "part": "Part 1: Texts", "title": "课文三 (课文) & 综合注释 (助动词要 1)"},
                {"pdf_page": 165, "printed_page": 162, "part": "Part 1: Texts", "title": "综合注释 (可以 1 能力可能 / 可以 2 许可)"},
                {"pdf_page": 166, "printed_page": 163, "part": "Part 1: Texts", "title": "综合注释 (能 / 会 / 正反疑问句)"},
                {"pdf_page": 167, "printed_page": 164, "part": "Part 1: Texts", "title": "综合注释 (例句) & 补充词语 & 课堂活动 (要 / 会小组问答)"},
                {"pdf_page": 168, "printed_page": 165, "part": "Part 1: Texts", "title": "课堂活动 (可以 / 能) & 综合练习 (听读辨调 / 熟读词语)"},
                {"pdf_page": 169, "printed_page": 166, "part": "Part 1: Texts", "title": "综合练习 (根据课文填空 / 选助动词填空)"},
                {"pdf_page": 170, "printed_page": 167, "part": "Part 1: Texts", "title": "综合练习 (选助动词续 / 选词填空)"},
                {"pdf_page": 171, "printed_page": 168, "part": "Part 1: Texts", "title": "综合练习 (选词填空续 / 看图说话 / 说一说写一写)"},
                {"pdf_page": 172, "printed_page": 169, "part": "Part 2: Writing Chinese Characters", "title": "汉字偏旁 (7) & 汉字组合 (7) & 写汉字"},
                {"pdf_page": 173, "printed_page": 170, "part": "Part 2: Writing Chinese Characters", "title": "日常用语 (Daily Expressions)"}
            ]
        }
    ]

    inventory = []

    # Front matter
    inventory.append({
        "pdf_page": 1,
        "printed_page": None,
        "assignment_type": "front_matter",
        "assignment_id": "front_matter-toc-p1",
        "title": "目录 Contents (Lessons 1-10)",
        "content_description": "Table of Contents page 1 (Lessons 1-10)",
        "extraction_status": "referenced_in_manifest",
        "is_lesson_page": False
    })
    inventory.append({
        "pdf_page": 2,
        "printed_page": None,
        "assignment_type": "front_matter",
        "assignment_id": "front_matter-toc-p2",
        "title": "目录 Contents (Lessons 11-21)",
        "content_description": "Table of Contents page 2 (Lessons 11-21, Summary I & II)",
        "extraction_status": "referenced_in_manifest",
        "is_lesson_page": False
    })
    inventory.append({
        "pdf_page": 3,
        "printed_page": None,
        "assignment_type": "front_matter",
        "assignment_id": "front_matter-toc-p3",
        "title": "目录 Contents (Lessons 22-30 & Back matter)",
        "content_description": "Table of Contents page 3 (Lessons 22-30, Summary III & IV, Vocabulary index, Map of China)",
        "extraction_status": "referenced_in_manifest",
        "is_lesson_page": False
    })

    # Lessons 1-15
    for ldef in lesson_defs:
        l_num = ldef["lesson_number"]
        l_id = f"dc2-ec1-l{l_num:02d}"
        for s in ldef["section_outline"]:
            inventory.append({
                "pdf_page": s["pdf_page"],
                "printed_page": s["printed_page"],
                "assignment_type": "lesson",
                "assignment_id": l_id,
                "lesson_number": l_num,
                "part": s["part"],
                "title": f"Lesson {l_num}: {ldef['title_zh']} - {s['title']}",
                "content_description": s["title"],
                "extraction_status": "extracted",
                "is_lesson_page": True
            })

    # Appendix page 174
    inventory.append({
        "pdf_page": 174,
        "printed_page": 171,
        "assignment_type": "appendix",
        "assignment_id": "dc2-ec1-app-lp01",
        "title": "语言点小结 (一) —— 疑问句 Summary of Language Points (I) — Interrogative Sentences",
        "content_description": "Beginning of Summary of Language Points (I) covering 6 types of interrogative sentences (partial, 1 page present in PDF)",
        "extraction_status": "extracted",
        "is_lesson_page": False
    })

    # Verify inventory count
    assert len(inventory) == 174, f"Inventory must have 174 items, got {len(inventory)}"
    
    # Check that all pdf_pages 1..174 are present
    pages_recorded = [x["pdf_page"] for x in inventory]
    assert pages_recorded == list(range(1, 175)), "Missing or unordered PDF pages in inventory"

    os.makedirs(os.path.dirname(output_json_path), exist_ok=True)
    with open(output_json_path, "w", encoding="utf-8") as f:
        json.dump({
            "book_id": "dc2-ec1",
            "source_pdf": "pdf-developing-chinese-2nd-edition-elementary-comprehensive-course-z-library_compress_261010145400.pdf",
            "total_physical_pages": 174,
            "page_offset_rule": "printed_page = pdf_page - 3 (for pdf_page in 4..174)",
            "page_inventory": inventory
        }, f, ensure_ascii=False, indent=2)
    print(f"Successfully generated {output_json_path} accounting for {len(inventory)} pages.")

if __name__ == "__main__":
    pdf_file = "user_uploaded_files/ttl=63d/user_uploaded/pdf-developing-chinese-2nd-edition-elementary-comprehensive-course-z-library_compress_261010145400.pdf"
    out_file = "chinese-corpus/reports/page-inventory.json"
    build_inventory(pdf_file, out_file)
