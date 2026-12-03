defmodule Greeter do
  def greet(name) do
    IO.puts("Hello, #{name}"

    nums = [1, 2, 3, 4]

    Enum.each(nums, fn n ->
      IO.puts(n)
    end)
  # missing `end` for greet/1
end
