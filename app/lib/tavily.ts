import axios from 'axios';

const TAVILY_API_KEY = process.env.TAVILY_API_KEY;

export async function searchWeb(query: string, maxResults: number = 5) {
  try {
    const response = await axios.post(
      'https://api.tavily.com/search',
      {
        api_key: TAVILY_API_KEY,
        query: query,
        search_depth: 'advanced',
        max_results: maxResults,
        include_answer: true,
        include_raw_content: false,
      },
      {
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    return {
      answer: response.data.answer,
      results: response.data.results.map((result: any) => ({
        title: result.title,
        url: result.url,
        content: result.content,
        score: result.score,
      })),
    };
  } catch (error: any) {
    console.error('Tavily API error:', error.response?.data || error.message);
    throw new Error('Failed to perform web search');
  }
}
